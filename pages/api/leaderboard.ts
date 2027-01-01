import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { HouseholdUser, withHousehold } from '../../lib/withAuth'
import { computePointsFromEvents, computeStreakForUser } from '../../lib/rulesEngine'
import { startOfLocalDay } from '../../lib/localTime'

async function handler(req: NextApiRequest, res: NextApiResponse, { householdId }: HouseholdUser){
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
  try{
    const { range = 'weekly' } = req.query

    let since: Date | undefined
    if (range === 'daily') since = startOfLocalDay()
    if (range === 'weekly') since = startOfLocalDay(-6)
    if (range === 'monthly') since = startOfLocalDay(-29)

    const members = await prisma.user.findMany({
      where: { householdId },
      select: { id: true, name: true, email: true },
    })

    // Single query for all events in the household (fixes N+1)
    const eventsWhere: any = { householdId }
    if (since) eventsWhere.occurredAt = { gte: since }
    const allEvents = await prisma.event.findMany({
      where: eventsWhere,
      select: { recordedById: true, eventType: true, points: true, activityId: true },
    })

    // Group events by user
    const eventsByUser = new Map<string, typeof allEvents>()
    for (const e of allEvents) {
      const list = eventsByUser.get(e.recordedById) || []
      list.push(e)
      eventsByUser.set(e.recordedById, list)
    }

    // Compute points per user from grouped events + compute streaks in parallel
    const results = await Promise.all(members.map(async (m: any) => {
      const userEvents = eventsByUser.get(m.id) || []
      const pts = computePointsFromEvents(m.id, userEvents)
      const streak = await computeStreakForUser(m.id, householdId)
      return {
        user: { id: m.id, name: m.name, email: m.email },
        points: pts.points,
        activities: pts.activitiesCount,
        streak,
        breakdown: pts.breakdown
      }
    }))

    results.sort((a,b) => b.points - a.points)
    const familyTotal = results.reduce((s,r) => s + r.points, 0)
    return res.json({ results, familyTotal })
  }catch(e){
    console.error(e)
    res.status(500).json({ error: 'server error' })
  }
}

export default withHousehold(handler)
