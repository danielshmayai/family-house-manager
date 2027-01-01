import type { Prisma, UserTask } from '@prisma/client'
import { startOfLocalDay } from './localTime'

export const TASKS_BONUS_POINTS = 20

/**
 * Completes a task, pays its points and, when it was the last open task a manager gave,
 * the bonus (at most one a day). With `needsApproval` the points wait for a manager. Returns null if the task was already completed.
 */
export async function completeTask(tx: Prisma.TransactionClient, task: UserTask, points: number, needsApproval = false) {
  const { count } = await tx.userTask.updateMany({
    where: { id: task.id, isCompleted: false },
    data: { isCompleted: true, completedAt: new Date() }
  })
  if (count === 0) return null

  const owner = { recordedById: task.assignedToId, householdId: task.householdId }
  if (task.activityId || points > 0) {
    await tx.event.create({
      data: {
        ...owner,
        eventType: task.activityId ? 'ACTIVITY_COMPLETED' : 'TASK_COMPLETED',
        userTaskId: task.id,
        activityId: task.activityId,
        points: needsApproval ? 0 : points,
        pendingPoints: needsApproval ? points : null,
        metadata: JSON.stringify({ source: 'task', taskId: task.id, title: task.title })
      }
    })
  }

  // Tasks people give themselves never count, or anyone could mint bonuses
  if (task.assignedById === task.assignedToId) return { bonusGranted: false }
  const givenTasks = {
    assignedToId: task.assignedToId,
    householdId: task.householdId,
    NOT: { assignedById: task.assignedToId }
  }
  const stillOpen = await tx.userTask.count({ where: { ...givenTasks, isCompleted: false } })
  const bonusToday = await tx.event.count({
    where: { ...owner, eventType: 'BONUS_TASKS_COMPLETED', occurredAt: { gte: startOfLocalDay() } }
  })
  if (stillOpen > 0 || bonusToday > 0) return { bonusGranted: false }

  const bonus = await tx.event.create({
    data: {
      ...owner,
      eventType: 'BONUS_TASKS_COMPLETED',
      points: TASKS_BONUS_POINTS,
      metadata: JSON.stringify({ tasksBonus: true })
    }
  })
  await tx.userTask.updateMany({
    where: { ...givenTasks, isCompleted: true, bonusEventId: null },
    data: { bonusEventId: bonus.id }
  })
  return { bonusGranted: true }
}

/** Reopens a task and takes back what completing it paid. Returns null if it was already open. */
export async function reopenTask(tx: Prisma.TransactionClient, task: UserTask) {
  const { count } = await tx.userTask.updateMany({
    where: { id: task.id, isCompleted: true },
    data: { isCompleted: false, completedAt: null, bonusEventId: null }
  })
  if (count === 0) return null

  await tx.event.deleteMany({ where: { userTaskId: task.id } })
  if (task.bonusEventId) {
    await tx.event.deleteMany({ where: { id: task.bonusEventId } })
    await tx.userTask.updateMany({ where: { bonusEventId: task.bonusEventId }, data: { bonusEventId: null } })
  }
  return { bonusGranted: false }
}
