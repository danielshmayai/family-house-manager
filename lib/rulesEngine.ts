import prisma from './prisma'
import { Event as EventModel } from '@prisma/client'
import { localDate, startOfLocalDay } from './localTime'

type ScoredEvent = Pick<EventModel, 'eventType' | 'points' | 'activityId'>

export type PointsResult = {
  userId: string
  points: number
  activitiesCount: number
  breakdown: Array<{ reason: string; points: number }>
}

export async function computePointsForUser(userId: string, householdId: string, since?: Date): Promise<PointsResult> {
  const where: any = { recordedById: userId, householdId }
  if (since) where.occurredAt = { gte: since }

  const events = await prisma.event.findMany({ where })
  return computePointsFromEvents(userId, events)
}

/** Compute points from a pre-fetched array of events (avoids N+1 queries) */
export function computePointsFromEvents(userId: string, events: ScoredEvent[]): PointsResult {
  let total = 0
  let activitiesCount = 0
  const breakdown: PointsResult['breakdown'] = []

  for (const e of events) {
    const pts = pointsForEvent(e)
    if (pts === 0) continue
    total += pts
    if (e.activityId) activitiesCount++
    breakdown.push({ reason: e.eventType, points: pts })
  }

  return { userId, points: total, activitiesCount, breakdown }
}

export function pointsForEvent(e: ScoredEvent): number {
  // If points are stored on the event (activity completions), use those directly
  if (e.points > 0) return e.points

  // Fallback rules for special event types without stored points
  switch(e.eventType){
    case 'LATE': return -5
    case 'ABSENT': return -10
    case 'BONUS_KINDNESS': return 8
    default: return 0
  }
}

/** Compute consecutive-day streak for a user by looking at event history */
export async function computeStreakForUser(userId: string, householdId: string): Promise<number> {
  const events = await prisma.event.findMany({
    where: {
      recordedById: userId,
      householdId,
      occurredAt: { gte: startOfLocalDay(-90) },
      activityId: { not: null }
    },
    select: { occurredAt: true }
  })
  const activeDays = new Set(events.map((e: { occurredAt: Date }) => localDate(e.occurredAt)))

  // A day with nothing recorded yet does not break the streak until it is over
  let daysAgo = activeDays.has(localDate(startOfLocalDay())) ? 0 : 1
  let streak = 0
  while (activeDays.has(localDate(startOfLocalDay(-daysAgo)))) {
    streak++
    daysAgo++
  }
  return streak
}
