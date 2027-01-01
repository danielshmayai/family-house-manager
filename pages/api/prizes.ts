import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { isManager } from '../../lib/apiAuth'
import { spendablePointsOf } from '../../lib/points'
import { rateLimit } from '../../lib/rateLimit'
import { HouseholdUser, requireManager, withHousehold } from '../../lib/withAuth'

const MAX_COST = 1_000_000

/** The prize a manager typed, or null if something is missing or out of range. */
function parsePrize(body: any): { name: string; icon: string; pointsCost: number } | null {
  const name = String(body?.name ?? '').trim()
  const icon = String(body?.icon ?? '').trim() || '🎁'
  const pointsCost = Number(body?.pointsCost)
  const valid = name && name.length <= 80 && icon.length <= 16 &&
    Number.isInteger(pointsCost) && pointsCost > 0 && pointsCost <= MAX_COST
  return valid ? { name, icon, pointsCost } : null
}

async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  const { householdId } = user

  if (req.method === 'GET') {
    const [prizes, redemptions, availablePoints] = await Promise.all([
      prisma.prize.findMany({ where: { householdId, archivedAt: null }, orderBy: { pointsCost: 'asc' } }),
      prisma.prizeRedemption.findMany({
        where: { householdId, ...(isManager(user.role) ? {} : { userId: user.id }) },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { user: { select: { id: true, name: true } } },
      }),
      spendablePointsOf(prisma, householdId, user.id),
    ])
    return res.json({ prizes, redemptions, availablePoints: Math.max(0, availablePoints) })
  }

  if (!['POST', 'PUT', 'DELETE'].includes(req.method ?? '')) return res.status(405).json({ error: 'Method not allowed' })
  if (!requireManager(user, res)) return
  if (rateLimit(req, res, { max: 30, windowMs: 60_000, keyPrefix: 'prizes' })) return

  if (req.method === 'DELETE') {
    // Archived, so that what members already redeemed keeps its points
    const { count } = await prisma.prize.updateMany({
      where: { id: String(req.query.id ?? ''), householdId, archivedAt: null },
      data: { archivedAt: new Date() },
    })
    return count ? res.json({ success: true }) : res.status(404).json({ error: 'Prize not found' })
  }

  const data = parsePrize(req.body)
  if (!data) return res.status(400).json({ error: 'name and a whole, positive pointsCost are required' })
  if (req.method === 'POST') {
    return res.status(201).json(await prisma.prize.create({ data: { ...data, householdId } }))
  }
  const { count } = await prisma.prize.updateMany({ where: { id: String(req.body.id ?? ''), householdId, archivedAt: null }, data })
  return count ? res.json({ success: true }) : res.status(404).json({ error: 'Prize not found' })
}

export default withHousehold(handler)
