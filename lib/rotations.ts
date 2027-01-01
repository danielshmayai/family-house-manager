import type { Prisma } from '@prisma/client'
import prisma from './prisma'
import { startOfLocalDay } from './localTime'
import { notifyTurn } from './notify'
import { calcNextPayAt } from './recurringPayments'

const ROTATION_INCLUDE = {
  members: { orderBy: { position: 'asc' }, include: { user: { select: { id: true, name: true, householdId: true } } } },
  activity: { select: { id: true, name: true, icon: true, defaultPoints: true, archivedAt: true } },
} satisfies Prisma.ChoreRotationInclude

type Rotation = Prisma.ChoreRotationGetPayload<{ include: typeof ROTATION_INCLUDE }>

/** When the turn after `from` starts: the next local midnight, or the next chosen weekday. */
function nextTurnAt(rotation: Pick<Rotation, 'frequency' | 'weekDay'>, from: Date): Date {
  return rotation.frequency === 'WEEKLY'
    ? calcNextPayAt('WEEKLY', rotation.weekDay, from)
    : startOfLocalDay(1, from)
}

/** Gives the chore to the next member. Returns who got it, or null if there was nothing to do. */
async function startTurn(rotation: Rotation, now: Date): Promise<string | null> {
  const members = rotation.members.filter(m => m.user.householdId === rotation.householdId)

  return prisma.$transaction(async tx => {
    // Nobody left to take turns, or the activity was deleted: stop instead of failing on every run
    const stopped = members.length === 0 || !!rotation.activity?.archivedAt
    const index = stopped ? 0 : rotation.nextIndex % members.length
    // Turns missed while the server was down are skipped, so nobody finds a pile of old chores.
    // Only from the values we read, so that exactly one run starts this turn.
    const { count } = await tx.choreRotation.updateMany({
      where: { id: rotation.id, isActive: true, nextRunAt: rotation.nextRunAt },
      data: stopped ? { isActive: false } : { nextIndex: (index + 1) % members.length, nextRunAt: nextTurnAt(rotation, now) },
    })
    if (count === 0 || stopped) return null

    const assigner = { select: { id: true } } as const
    const assignedBy =
      await tx.user.findFirst({ where: { id: rotation.createdById, householdId: rotation.householdId }, ...assigner }) ??
      await tx.user.findFirst({ where: { role: 'ADMIN', householdId: rotation.householdId }, ...assigner })
    const assignedToId = members[index].userId

    // The turn is over, so a chore that was not done does not stay open next to the new one
    await tx.userTask.deleteMany({ where: { rotationId: rotation.id, isCompleted: false } })
    await tx.userTask.create({
      data: {
        title: rotation.title,
        activityId: rotation.activityId,
        points: rotation.activityId ? null : rotation.points,
        assignedById: assignedBy?.id ?? assignedToId,
        assignedToId,
        householdId: rotation.householdId,
        rotationId: rotation.id,
      },
    })
    return assignedToId
  })
}

/** Starts every turn that is due. Returns how many started. */
export async function processDueRotations(now: Date = new Date(), id?: string): Promise<number> {
  const due = await prisma.choreRotation.findMany({
    where: { id, isActive: true, nextRunAt: { lte: now } },
    include: ROTATION_INCLUDE,
  })
  let started = 0
  for (const rotation of due) {
    try {
      const userId = await startTurn(rotation, now)
      if (!userId) continue
      started++
      await notifyTurn(userId, rotation.title)
    } catch (error) {
      // One broken rotation must not hold up the other families; it is retried on the next run
      console.error(`[rotation] ${rotation.id} failed:`, error)
    }
  }
  return started
}

export function listRotations(householdId: string) {
  return prisma.choreRotation.findMany({ where: { householdId }, include: ROTATION_INCLUDE, orderBy: { createdAt: 'desc' } })
}
