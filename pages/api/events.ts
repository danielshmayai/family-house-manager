import { NextApiRequest, NextApiResponse } from 'next'
import type { Prisma } from '@prisma/client'
import prisma from '../../lib/prisma'
import { isManager } from '../../lib/apiAuth'
import { HouseholdUser, withHousehold } from '../../lib/withAuth'
import { rateLimit } from '../../lib/rateLimit'
import { notifyOnBehalf } from '../../lib/notify'
import { imageIdFromUrl, isStorableImage, storeImage } from '../../lib/images'
import { startOfLocalDay } from '../../lib/localTime'

class AlreadyDoneToday extends Error {}

/** Event metadata as an object. Text that is not a JSON object is kept as a note. */
function parseMetadata(value: unknown): Record<string, unknown> | null {
  if (!value) return null
  if (typeof value === 'object') return { ...value }
  try {
    const parsed = JSON.parse(String(value))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
  } catch { /* plain text */ }
  return { note: String(value) }
}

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

      const byManager = isManager(sessionUser.role)
      let occurredAt = new Date()
      if (byManager && payload.occurredAt) {
        occurredAt = new Date(payload.occurredAt)
        if (isNaN(occurredAt.getTime()) || occurredAt > new Date()) {
          return res.status(400).json({ error: 'Invalid occurredAt' })
        }
      }

      const meta = parseMetadata(payload.meta || payload.metadata)
      const photo = meta?.photo
      if (photo && !isStorableImage(photo)) {
        return res.status(400).json({ error: 'Invalid photo' })
      }
      const data: Prisma.EventUncheckedCreateInput = {
        eventType: String(payload.eventType),
        recordedById: user.id,
        householdId: sessionUser.householdId,
        occurredAt
      }

      let oncePerDay = false
      let activityPoints = 0
      if (payload.activityId) {
        const activity = await prisma.activity.findUnique({
          where: { id: String(payload.activityId) },
          include: { category: { select: { householdId: true } } },
        })
        const owner = activity?.category?.householdId
        if (!activity || activity.archivedAt || (owner && owner !== sessionUser.householdId)) {
          return res.status(400).json({ error: 'Invalid activityId' })
        }

        if (activity.requiresNote && !meta?.note) {
          return res.status(400).json({ error: 'This activity requires a note' })
        }
        if (activity.requiresPhoto && !photo) {
          return res.status(400).json({ error: 'This activity requires a photo' })
        }

        data.activityId = activity.id
        activityPoints = activity.defaultPoints
        oncePerDay = activity.frequency === 'DAILY'
      } else if (!byManager) {
        return res.status(403).json({ error: 'Only managers can record points without an activity' })
      }

      // Points are worth money, so a member always gets exactly what the activity is set to
      const requested = Number(payload.points)
      data.points = byManager && requested > 0 ? Math.trunc(requested) : activityPoints
      if (data.points > 10000) {
        return res.status(400).json({ error: 'Points must be between 0 and 10000' })
      }

      const e = await prisma.$transaction(async tx => {
        // Written before the duplicate check: the write takes SQLite's lock, so parallel taps queue
        const created = await tx.event.create({
          data,
          include: {
            activity: { select: { id: true, name: true, icon: true, defaultPoints: true } }
          }
        })
        if (oncePerDay) {
          const duplicate = await tx.event.findFirst({
            where: {
              id: { not: created.id },
              activityId: created.activityId,
              recordedById: user.id,
              occurredAt: { gte: startOfLocalDay(0, occurredAt), lt: startOfLocalDay(1, occurredAt) }
            },
            select: { id: true }
          })
          if (duplicate) throw new AlreadyDoneToday()
        }
        if (!meta) return created
        const url = photo ? await storeImage(tx, sessionUser.householdId, photo) : undefined
        const metadata = JSON.stringify({ ...meta, photo: url })
        await tx.event.update({ where: { id: created.id }, data: { metadata } })
        return { ...created, metadata }
      }).catch((err: unknown) => {
        if (err instanceof AlreadyDoneToday) return null
        throw err
      })
      if (!e) return res.status(409).json({ error: 'You already completed this activity today!' })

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

      const photoId = imageIdFromUrl(parseMetadata(event.metadata)?.photo)
      await prisma.$transaction([
        prisma.event.delete({ where: { id: eventId } }),
        prisma.storedImage.deleteMany({ where: { id: photoId ?? '', householdId: sessionUser.householdId } })
      ])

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
