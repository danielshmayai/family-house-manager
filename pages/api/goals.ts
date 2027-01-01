import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { AMOUNT_ERROR, balanceNis, parseAmount, toAgorot } from '../../lib/money'
import { rateLimit } from '../../lib/rateLimit'
import { HouseholdUser, withHousehold } from '../../lib/withAuth'

const MAX_GOALS = 10

/** A member's own savings goals, with their wallet balance to measure progress against. */
async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  if (req.method === 'GET') {
    const [goals, wallet] = await Promise.all([
      prisma.savingsGoal.findMany({ where: { userId: user.id }, orderBy: { targetAgorot: 'asc' } }),
      prisma.wallet.findUnique({ where: { userId: user.id } }),
    ])
    return res.json({
      goals: goals.map(({ id, name, targetAgorot }) => ({ id, name, target: targetAgorot / 100 })),
      balance: wallet ? balanceNis(wallet) : 0,
    })
  }

  if (req.method !== 'POST' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' })
  if (rateLimit(req, res, { max: 20, windowMs: 60_000, keyPrefix: 'goals' })) return

  if (req.method === 'POST') {
    const name = String(req.body?.name ?? '').trim()
    const target = parseAmount(req.body?.target)
    if (!name || name.length > 80) return res.status(400).json({ error: 'name is required, up to 80 characters' })
    if (target === null) return res.status(400).json({ error: AMOUNT_ERROR })
    if (await prisma.savingsGoal.count({ where: { userId: user.id } }) >= MAX_GOALS) {
      return res.status(409).json({ error: `Up to ${MAX_GOALS} goals` })
    }
    const goal = await prisma.savingsGoal.create({ data: { userId: user.id, name, targetAgorot: toAgorot(target) } })
    return res.status(201).json({ id: goal.id, name, target })
  }

  const { count } = await prisma.savingsGoal.deleteMany({ where: { id: String(req.query.id ?? ''), userId: user.id } })
  return count ? res.json({ success: true }) : res.status(404).json({ error: 'Goal not found' })
}

export default withHousehold(handler)
