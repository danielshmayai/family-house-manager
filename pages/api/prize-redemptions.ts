import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { isManager } from '../../lib/apiAuth'
import { notifyManagers, notifyOnBehalf } from '../../lib/notify'
import { spendablePointsOf } from '../../lib/points'
import { rateLimit } from '../../lib/rateLimit'
import { HouseholdUser, withHousehold } from '../../lib/withAuth'

class NotEnoughPoints extends Error {}

/** POST { prizeId } spends points on a prize. PATCH { id, status } hands it over, or cancels it and returns the points. */
async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  const { householdId } = user
  if (req.method !== 'POST' && req.method !== 'PATCH') return res.status(405).json({ error: 'Method not allowed' })
  if (rateLimit(req, res, { max: 20, windowMs: 60_000, keyPrefix: 'prize-redemptions' })) return

  if (req.method === 'POST') {
    const prize = await prisma.prize.findFirst({
      where: { id: String(req.body?.prizeId ?? ''), householdId, archivedAt: null },
    })
    if (!prize) return res.status(404).json({ error: 'Prize not found' })

    const redemption = await prisma.$transaction(async tx => {
      // Written before the check: the write takes SQLite's lock, so parallel taps cannot spend the same points
      const created = await tx.prizeRedemption.create({
        data: { prizeId: prize.id, householdId, userId: user.id, prizeName: prize.name, pointsCost: prize.pointsCost },
      })
      if (await spendablePointsOf(tx, householdId, user.id) < 0) throw new NotEnoughPoints()
      return created
    }).catch((err: unknown) => {
      if (err instanceof NotEnoughPoints) return null
      throw err
    })
    if (!redemption) return res.status(400).json({ error: 'Not enough points' })

    await notifyManagers(user, { kind: 'PRIZE_REDEEMED', subject: prize.name, points: prize.pointsCost })
    return res.status(201).json(redemption)
  }

  const { id, status } = req.body ?? {}
  if (status !== 'FULFILLED' && status !== 'CANCELLED') {
    return res.status(400).json({ error: 'status must be FULFILLED or CANCELLED' })
  }
  const redemption = await prisma.prizeRedemption.findFirst({
    where: { id: String(id ?? ''), householdId },
    include: { user: { select: { id: true, name: true } } },
  })
  if (!redemption) return res.status(404).json({ error: 'Redemption not found' })
  // Members may only change their mind about their own prize
  if (!isManager(user.role) && (redemption.userId !== user.id || status !== 'CANCELLED')) {
    return res.status(403).json({ error: 'Managers only' })
  }

  const { count } = await prisma.prizeRedemption.updateMany({
    where: { id: redemption.id, status: 'PENDING' },
    data: { status, handledAt: new Date() },
  })
  if (count === 0) return res.status(409).json({ error: 'Already handled' })

  await notifyOnBehalf({
    actor: user,
    target: redemption.user,
    kind: status === 'FULFILLED' ? 'PRIZE_FULFILLED' : 'PRIZE_CANCELLED',
    subject: redemption.prizeName,
    points: redemption.pointsCost,
  })
  return res.json({ success: true })
}

export default withHousehold(handler)
