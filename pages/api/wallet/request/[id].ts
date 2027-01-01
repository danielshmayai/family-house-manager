import { NextApiRequest, NextApiResponse } from 'next'
import type { Prisma } from '@prisma/client'
import prisma from '../../../../lib/prisma'
import { getSessionUser, isManager } from '../../../../lib/apiAuth'
import { balanceNis, creditWallet } from '../../../../lib/money'
import { withLogging } from '../../../../lib/withLogging'
import { notifyOnBehalf } from '../../../../lib/notify'

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PUT') return res.status(405).json({ error: 'Method not allowed' })

  const sessionUser = await getSessionUser(req, res)
  if (!sessionUser) return res.status(401).json({ error: 'Unauthorized' })

  if (!isManager(sessionUser.role)) {
    return res.status(403).json({ error: 'Only managers can review wallet requests' })
  }

  const { action } = req.body
  if (!['APPROVE', 'DENY'].includes(action)) {
    return res.status(400).json({ error: 'action must be APPROVE or DENY' })
  }

  const walletReq = await prisma.walletRequest.findUnique({
    where: { id: String(req.query.id) },
  })

  if (!walletReq) return res.status(404).json({ error: 'Request not found' })
  if (walletReq.status !== 'PENDING') return res.status(409).json({ error: 'Request already reviewed' })
  if (walletReq.householdId !== sessionUser.householdId) {
    return res.status(403).json({ error: 'Access denied' })
  }

  // The PENDING condition makes the first reviewer win, so a double tap cannot pay twice
  const claim = (tx: Prisma.TransactionClient, status: 'APPROVED' | 'DENIED') =>
    tx.walletRequest.updateMany({
      where: { id: walletReq.id, status: 'PENDING' },
      data: { status, reviewedById: sessionUser.id, reviewedAt: new Date() },
    })

  if (action === 'DENY') {
    const { count } = await claim(prisma, 'DENIED')
    if (count === 0) return res.status(409).json({ error: 'Request already reviewed' })
    await notifyOnBehalf({
      actor: sessionUser,
      target: { id: walletReq.userId },
      kind: 'WALLET_REQUEST_DENIED',
      amount: walletReq.amount,
      description: walletReq.description,
    })
    return res.json({ success: true, status: 'DENIED' })
  }

  const finalWallet = await prisma.$transaction(async tx => {
    const { count } = await claim(tx, 'APPROVED')
    if (count === 0) return null
    return creditWallet(tx, {
      userId: walletReq.userId,
      amount: walletReq.amount,
      type: 'CREDIT',
      description: walletReq.description,
      createdById: sessionUser.id,
    })
  })
  if (!finalWallet) return res.status(409).json({ error: 'Request already reviewed' })

  await notifyOnBehalf({
    actor: sessionUser,
    target: { id: walletReq.userId },
    kind: 'WALLET_REQUEST_APPROVED',
    amount: walletReq.amount,
    balance: balanceNis(finalWallet),
    description: walletReq.description,
  })

  return res.json({ success: true, status: 'APPROVED', balance: balanceNis(finalWallet) })
}

export default withLogging(handler)
