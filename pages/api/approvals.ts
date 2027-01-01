import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { deleteEventPhoto } from '../../lib/images'
import { notifyOnBehalf } from '../../lib/notify'
import { rateLimit } from '../../lib/rateLimit'
import { reopenTask } from '../../lib/userTasks'
import { HouseholdUser, requireManager, withHousehold } from '../../lib/withAuth'

const INCLUDE = {
  activity: { select: { id: true, name: true, icon: true } },
  recordedBy: { select: { id: true, name: true } },
} as const

/** GET lists what waits for a manager. POST { eventId, approve } pays the points or sends the chore back. */
async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  if (!requireManager(user, res)) return
  const { householdId } = user

  if (req.method === 'GET') {
    return res.json(await prisma.event.findMany({
      where: { householdId, pendingPoints: { not: null } },
      orderBy: { occurredAt: 'asc' },
      include: INCLUDE,
    }))
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (rateLimit(req, res, { max: 60, windowMs: 60_000, keyPrefix: 'approvals' })) return

  const { eventId, approve } = req.body
  if (!eventId || typeof approve !== 'boolean') {
    return res.status(400).json({ error: 'eventId and approve are required' })
  }
  const event = await prisma.event.findFirst({ where: { id: String(eventId), householdId }, include: INCLUDE })
  if (!event) return res.status(404).json({ error: 'Event not found' })
  const points = event.pendingPoints
  if (points === null) return res.status(409).json({ error: 'Already handled' })

  const handled = await prisma.$transaction(async tx => {
    // The pendingPoints condition lets exactly one of two parallel answers through
    const pending = { id: event.id, pendingPoints: points }
    if (approve) {
      const { count } = await tx.event.updateMany({ where: pending, data: { points, pendingPoints: null } })
      return count > 0
    }
    const { count } = await tx.event.deleteMany({ where: pending })
    if (count === 0) return false
    await deleteEventPhoto(tx, event)
    const task = event.userTaskId && await tx.userTask.findUnique({ where: { id: event.userTaskId } })
    if (task) await reopenTask(tx, task)
    return true
  })
  if (!handled) return res.status(409).json({ error: 'Already handled' })

  await notifyOnBehalf({
    actor: user,
    target: event.recordedBy,
    kind: approve ? 'POINTS_APPROVED' : 'POINTS_REJECTED',
    subject: event.activity?.name || event.eventType,
    points,
  })
  return res.json({ success: true })
}

export default withHousehold(handler)
