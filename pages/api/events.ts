import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { isManager } from '../../lib/apiAuth'
import { HouseholdUser, withHousehold } from '../../lib/withAuth'
import { rateLimit } from '../../lib/rateLimit'
import { notifyOnBehalf } from '../../lib/notify'

async function handler(req: NextApiRequest, res: NextApiResponse, sessionUser: HouseholdUser){
  try{
    if (req.method === 'POST'){
      if (rateLimit(req, res, { max: 30, windowMs: 60_000, keyPrefix: 'events-post' })) return
      const payload = req.body
      if (!payload || !payload.eventType || !payload.recordedById) {
        return res.status(400).json({ error: 'eventType and recordedById are required' })
      }

      if (sessionUser.id !== payload.recordedById && !isManager(sessionUser.role)) {
        return res.status(403).json({ error: 'You can only record events for yourself' })
      }

      // The recorded user must be in the caller's household; anyone else looks nonexistent
      const user = await prisma.user.findUnique({ where: { id: String(payload.recordedById) } })
      if (!user || user.householdId !== sessionUser.householdId) return res.status(400).json({ error: 'Invalid recordedById' })

      const data: any = {
        eventType: payload.eventType,
        recordedById: user.id,
        householdId: sessionUser.householdId,
        occurredAt: payload.occurredAt ? new Date(payload.occurredAt) : new Date()
      }

      // Handle activityId — validate, deduplicate DAILY, resolve points
      if (payload.activityId) {
        const activity = await prisma.activity.findUnique({
          where: { id: String(payload.activityId) },
          include: { category: { select: { householdId: true } } },
        })
        const owner = activity?.category?.householdId
        if (!activity || (owner && owner !== sessionUser.householdId)) return res.status(400).json({ error: 'Invalid activityId' })

        // Deduplication: prevent completing a DAILY activity more than once per user per day
        // Use client-provided day boundaries if available, otherwise use server time
        if (activity.frequency === 'DAILY') {
          let startOfDay: Date
          let endOfDay: Date

          if (payload.dayStart && payload.dayEnd) {
            // Client sends their local day boundaries as ISO strings
            startOfDay = new Date(payload.dayStart)
            endOfDay = new Date(payload.dayEnd)
            // Sanity check: boundaries should be within ~25 hours of each other
            const diff = endOfDay.getTime() - startOfDay.getTime()
            if (diff < 0 || diff > 25 * 60 * 60 * 1000) {
              return res.status(400).json({ error: 'Invalid day boundaries' })
            }
          } else {
            startOfDay = new Date()
            startOfDay.setHours(0, 0, 0, 0)
            endOfDay = new Date()
            endOfDay.setHours(23, 59, 59, 999)
          }

          const existing = await prisma.event.findFirst({
            where: {
              activityId: payload.activityId,
              recordedById: payload.recordedById,
              occurredAt: { gte: startOfDay, lte: endOfDay }
            }
          })
          if (existing) {
            return res.status(409).json({ error: 'You already completed this activity today!' })
          }
        }

        // Enforce requiresNote
        if (activity.requiresNote && !payload.metadata) {
          return res.status(400).json({ error: 'This activity requires a note' })
        }

        // Enforce requiresPhoto
        if (activity.requiresPhoto) {
          let meta: any = {}
          try { meta = JSON.parse(payload.metadata || '{}') } catch {}
          if (!meta.photo) {
            return res.status(400).json({ error: 'This activity requires a photo' })
          }
        }

        data.activityId = payload.activityId

        // Resolve points: use activity default unless client provides a valid positive value
        const clientPoints = payload.points !== undefined && payload.points !== null ? Number(payload.points) : null
        data.points = (clientPoints !== null && clientPoints > 0) ? clientPoints : activity.defaultPoints
      } else {
        const clientPoints = payload.points !== undefined && payload.points !== null ? Number(payload.points) : 0
        data.points = clientPoints >= 0 ? clientPoints : 0
      }

      // Validate point range
      if (data.points < 0 || data.points > 10000) {
        return res.status(400).json({ error: 'Points must be between 0 and 10000' })
      }

      // Legacy taskId support
      if (payload.taskId) {
        const task = await prisma.task.findUnique({ where: { id: payload.taskId } })
        if (!task) return res.status(400).json({ error: 'Invalid taskId' })
        data.taskId = payload.taskId
      }

      if (payload.meta || payload.metadata) {
        const metaValue = payload.meta || payload.metadata
        data.metadata = typeof metaValue === 'string' ? metaValue : JSON.stringify(metaValue)
      }

      try {
        const e = await prisma.event.create({
          data,
          include: {
            activity: { select: { id: true, name: true, icon: true, defaultPoints: true } }
          }
        })
        if (sessionUser.id !== user.id) {
          await notifyOnBehalf({
            actor: sessionUser,
            target: user,
            kind: 'POINTS_ADDED',
            subject: e.activity?.name || e.eventType,
            points: e.points,
          })
        }
        return res.json(e)
      } catch(err: any) {
        console.error('prisma event.create error', err)
        if (err?.code === 'P2003') return res.status(400).json({ error: 'Foreign key constraint failed', details: err.meta })
        return res.status(500).json({ error: 'server error' })
      }
    }

    if (req.method === 'GET'){
      const { userId } = req.query

      const where: any = { householdId: sessionUser.householdId }
      if (userId) where.recordedById = String(userId)
      const events = await prisma.event.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        take: 100,
        include: {
          activity: { select: { id: true, name: true, icon: true, defaultPoints: true } }
        }
      })
      return res.json(events)
    }

    if (req.method === 'DELETE') {
      const { id } = req.query

      if (!id) {
        return res.status(400).json({ error: 'id is required' })
      }

      const eventId = String(id)

      const event = await prisma.event.findUnique({
        where: { id: eventId },
        include: {
          activity: { select: { id: true, name: true, icon: true, defaultPoints: true } },
          recordedBy: { select: { id: true, name: true } }
        }
      })

      if (!event) {
        return res.status(404).json({ error: 'Event not found' })
      }

      // Verify session user belongs to the same household as the event
      if (event.householdId !== sessionUser.householdId) {
        return res.status(403).json({ error: 'You do not have access to this household' })
      }

      // Permission check: only the user who recorded or a manager/admin can delete
      if (sessionUser.id !== event.recordedById) {
        if (!isManager(sessionUser.role)) {
          return res.status(403).json({ error: 'You can only undo your own events' })
        }
      }

      await prisma.event.delete({ where: { id: eventId } })

      await notifyOnBehalf({
        actor: sessionUser,
        target: event.recordedBy || { id: event.recordedById },
        kind: 'POINTS_REMOVED',
        subject: event.activity?.name || event.eventType,
        points: event.points,
      })

      return res.json({
        success: true,
        reverted: {
          eventId: event.id,
          activityName: event.activity?.name || event.eventType,
          pointsReverted: event.points,
          user: event.recordedBy?.name || event.recordedById
        }
      })
    }

    res.status(405).end()
  }catch(e: any){
    console.error('[events] error:', e?.stack || e)
    res.status(500).json({ error: 'server error' })
  }
}

export default withHousehold(handler)
