import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { rateLimit } from '../../lib/rateLimit'
import { listRotations, processDueRotations } from '../../lib/rotations'
import { HouseholdUser, requireManager, withHousehold } from '../../lib/withAuth'

/** Chores that move to the next member every day or week. Managers only. */
async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  if (!requireManager(user, res)) return
  const { householdId } = user

  if (req.method === 'GET') return res.json(await listRotations(householdId))
  if (!['POST', 'PUT', 'DELETE'].includes(req.method ?? '')) return res.status(405).json({ error: 'Method not allowed' })
  if (rateLimit(req, res, { max: 20, windowMs: 60_000, keyPrefix: 'rotations' })) return

  if (req.method === 'DELETE') {
    const { count } = await prisma.choreRotation.deleteMany({ where: { id: String(req.query.id ?? ''), householdId } })
    return count ? res.json({ success: true }) : res.status(404).json({ error: 'Rotation not found' })
  }

  if (req.method === 'PUT') {
    const { id, isActive } = req.body ?? {}
    if (typeof isActive !== 'boolean') return res.status(400).json({ error: 'isActive is required' })
    const { count } = await prisma.choreRotation.updateMany({ where: { id: String(id ?? ''), householdId }, data: { isActive } })
    if (count === 0) return res.status(404).json({ error: 'Rotation not found' })
    // If a turn came due during the pause, it starts now
    if (isActive) await processDueRotations(new Date(), String(id))
    return res.json({ success: true })
  }

  const { frequency, memberIds, activityId } = req.body ?? {}
  const weekDay = Number(req.body?.weekDay ?? 7)
  const points = Number(req.body?.points ?? 0)
  if (frequency !== 'DAILY' && frequency !== 'WEEKLY') {
    return res.status(400).json({ error: 'frequency must be DAILY or WEEKLY' })
  }
  if (!Number.isInteger(weekDay) || weekDay < 1 || weekDay > 7) return res.status(400).json({ error: 'weekDay must be 1–7' })
  if (!Number.isInteger(points) || points < 0 || points > 10000) return res.status(400).json({ error: 'points must be 0–10000' })

  const ids = Array.isArray(memberIds) ? [...new Set(memberIds.map(String))] : []
  const found = await prisma.user.count({ where: { id: { in: ids }, householdId } })
  if (ids.length < 2 || found !== ids.length) {
    return res.status(400).json({ error: 'Choose at least two members of this household' })
  }

  const activity = activityId
    ? await prisma.activity.findFirst({ where: { id: String(activityId), archivedAt: null, category: { householdId } } })
    : null
  if (activityId && !activity) return res.status(400).json({ error: 'Invalid activityId' })
  const title = String(req.body?.title ?? '').trim() || activity?.name
  if (!title || title.length > 120) return res.status(400).json({ error: 'title is required, up to 120 characters' })

  const rotation = await prisma.choreRotation.create({
    data: {
      householdId, title, frequency, weekDay,
      activityId: activity?.id ?? null,
      points: activity ? 0 : points,
      createdById: user.id,
      nextRunAt: new Date(),
      members: { create: ids.map((userId, position) => ({ userId, position })) },
    },
  })
  // The first member starts right away instead of at the next timer run
  await processDueRotations(new Date(), rotation.id)
  return res.status(201).json({ id: rotation.id })
}

export default withHousehold(handler)
