import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../../../lib/prisma'
import { getSessionUser, isManager } from '../../../../lib/apiAuth'
import { AMOUNT_ERROR, parseAmount } from '../../../../lib/money'
import { rateLimit } from '../../../../lib/rateLimit'
import { withLogging } from '../../../../lib/withLogging'
import { notifyOnBehalf } from '../../../../lib/notify'

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const sessionUser = await getSessionUser(req, res)
  if (!sessionUser) return res.status(401).json({ error: 'Unauthorized' })

  if (!sessionUser.householdId) {
    return res.status(400).json({ error: 'You are not in a household' })
  }

  // GET — manager sees pending requests; member sees their own
  if (req.method === 'GET') {
    if (isManager(sessionUser.role)) {
      const requests = await prisma.walletRequest.findMany({
        where: { householdId: sessionUser.householdId, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, name: true, email: true } } },
      })
      return res.json(requests)
    }

    const requests = await prisma.walletRequest.findMany({
      where: { userId: sessionUser.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    })
    return res.json(requests)
  }

  // POST — member submits a money request
  if (req.method === 'POST') {
    if (rateLimit(req, res, { max: 10, windowMs: 60_000, keyPrefix: 'wallet-request' })) return

    const { amount, description } = req.body
    const parsedAmount = parseAmount(amount)

    if (parsedAmount === null) {
      return res.status(400).json({ error: AMOUNT_ERROR })
    }

    const request = await prisma.walletRequest.create({
      data: {
        userId: sessionUser.id,
        householdId: sessionUser.householdId,
        amount: parsedAmount,
        description: description || null,
        status: 'PENDING',
      },
    })

    const managers = await prisma.user.findMany({
      where: { householdId: sessionUser.householdId, role: { in: ['ADMIN', 'MANAGER'] } },
      select: { id: true, name: true },
    })
    await notifyOnBehalf({
      actor: sessionUser,
      target: managers,
      kind: 'WALLET_REQUEST_CREATED',
      amount: parsedAmount,
      description,
    })

    return res.status(201).json(request)
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

export default withLogging(handler)
