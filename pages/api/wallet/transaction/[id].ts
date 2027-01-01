import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../../../lib/prisma'
import { getSessionUser, isManager } from '../../../../lib/apiAuth'
import { balanceNis, toAgorot } from '../../../../lib/money'
import { withLogging } from '../../../../lib/withLogging'
import { notifyOnBehalf } from '../../../../lib/notify'

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' })

  const sessionUser = await getSessionUser(req, res)
  if (!sessionUser) return res.status(401).json({ error: 'Unauthorized' })

  if (!isManager(sessionUser.role)) {
    return res.status(403).json({ error: 'Only managers can cancel transactions' })
  }

  const tx = await prisma.walletTransaction.findUnique({
    where: { id: String(req.query.id) },
    include: { wallet: { include: { user: { select: { id: true, householdId: true } } } } }
  })

  if (!tx) return res.status(404).json({ error: 'Transaction not found' })

  // Verify household
  if (tx.wallet.user.householdId !== sessionUser.householdId) {
    return res.status(403).json({ error: 'Access denied' })
  }

  // Reverse the balance impact:
  // CREDIT / POINTS_CONVERSION / RECURRING added funds → subtract it back
  // DEBIT removed funds → add it back
  const reversal = tx.type === 'DEBIT' ? tx.amount : -tx.amount
  const isRobux = tx.currency === 'ROBUX'

  let updatedWallet
  try {
    [updatedWallet] = await prisma.$transaction([
      prisma.wallet.update({
        where: { id: tx.walletId },
        data: isRobux
          ? { robuxBalance: { increment: reversal } }
          : { balanceAgorot: { increment: toAgorot(reversal) } },
      }),
      prisma.walletTransaction.delete({ where: { id: tx.id } }),
    ])
  } catch (err) {
    // A parallel cancel already deleted the row; the transaction rolled back, so the balance moved only once
    if ((err as { code?: string }).code === 'P2025') {
      return res.status(404).json({ error: 'Transaction not found' })
    }
    throw err
  }

  await notifyOnBehalf({
    actor: sessionUser,
    target: { id: tx.wallet.user.id },
    kind: 'WALLET_TX_CANCELLED',
    amount: tx.amount,
    currency: isRobux ? 'ROBUX' : 'NIS',
    balanceDelta: reversal,
    balance: isRobux ? updatedWallet.robuxBalance : balanceNis(updatedWallet),
    description: tx.description,
  })

  return res.json({ success: true, balanceAdjustment: reversal })
}

export default withLogging(handler)
