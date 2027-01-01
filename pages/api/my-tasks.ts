import { NextApiRequest, NextApiResponse } from 'next'
import type { Prisma, UserTask } from '@prisma/client'
import prisma from '../../lib/prisma'
import { getSessionUser, isManager } from '../../lib/apiAuth'
import { notifyOnBehalf } from '../../lib/notify'
import { startOfLocalDay } from '../../lib/localTime'

const TASKS_BONUS_POINTS = 20

const TASK_INCLUDE = {
  assignedBy: { select: { id: true, name: true, role: true } },
  assignedTo: { select: { id: true, name: true } },
  activity: { select: { id: true, name: true, icon: true, defaultPoints: true } }
}

/**
 * Completes a task, pays its points and, when it was the last open task a manager gave,
 * the bonus (at most one a day). Returns null if the task was already completed.
 */
async function completeTask(tx: Prisma.TransactionClient, task: UserTask, points: number) {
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
        points,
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
async function reopenTask(tx: Prisma.TransactionClient, task: UserTask) {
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

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const sessionUser = await getSessionUser(req, res)
  if (!sessionUser) return res.status(401).json({ error: 'Unauthorized' })
  if (!sessionUser.householdId) return res.status(400).json({ error: 'No household' })

  // ── GET: fetch tasks for a user ───────────────────────────────────────────
  if (req.method === 'GET') {
    const targetUserId = (req.query.userId as string) || sessionUser.id

    // Only managers can view other users' tasks
    if (targetUserId !== sessionUser.id && !isManager(sessionUser.role)) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    const tasks = await prisma.userTask.findMany({
      where: {
        assignedToId: targetUserId,
        householdId: sessionUser.householdId
      },
      include: TASK_INCLUDE,
      orderBy: [{ isCompleted: 'asc' }, { createdAt: 'desc' }]
    })

    return res.status(200).json(tasks)
  }

  // ── POST: create a new task ───────────────────────────────────────────────
  if (req.method === 'POST') {
    const { title, description, assignedToId, activityId, points } = req.body

    if (!title?.trim()) return res.status(400).json({ error: 'Title is required' })

    // Custom points only allowed for managers assigning to others, and only without an activity
    const customPoints = (!activityId && isManager(sessionUser.role) && points !== undefined)
      ? Math.max(0, Math.min(10000, parseInt(points, 10) || 0))
      : null

    const targetId = assignedToId || sessionUser.id

    // Members can only assign tasks to themselves
    if (targetId !== sessionUser.id && !isManager(sessionUser.role)) {
      return res.status(403).json({ error: 'Members can only create tasks for themselves' })
    }

    // Verify target user belongs to same household
    const targetUser = await prisma.user.findFirst({
      where: { id: targetId, householdId: sessionUser.householdId }
    })
    if (!targetUser) return res.status(400).json({ error: 'Target user not found in household' })

    if (activityId) {
      const activity = await prisma.activity.findFirst({
        where: {
          id: String(activityId),
          archivedAt: null,
          category: { OR: [{ householdId: sessionUser.householdId }, { householdId: null }] }
        },
        select: { id: true }
      })
      if (!activity) return res.status(400).json({ error: 'Invalid activityId' })
    }

    const task = await prisma.userTask.create({
      data: {
        title: title.trim(),
        description: description?.trim() || null,
        activityId: activityId || null,
        points: customPoints,
        assignedById: sessionUser.id,
        assignedToId: targetId,
        householdId: sessionUser.householdId
      },
      include: TASK_INCLUDE
    })

    await notifyOnBehalf({
      actor: sessionUser,
      target: targetUser,
      kind: 'TASK_ASSIGNED',
      subject: task.title,
    })

    return res.status(201).json(task)
  }

  // ── PUT: toggle task completion ───────────────────────────────────────────
  if (req.method === 'PUT') {
    const { id, isCompleted } = req.body

    if (!id) return res.status(400).json({ error: 'Task id is required' })

    const task = await prisma.userTask.findUnique({
      where: { id: String(id) },
      include: {
        assignedBy: { select: { role: true } },
        assignedTo: { select: { id: true, name: true } },
        activity: { select: { id: true, defaultPoints: true } }
      }
    })
    if (!task) return res.status(404).json({ error: 'Task not found' })
    if (task.householdId !== sessionUser.householdId) return res.status(403).json({ error: 'Forbidden' })

    // Only the assigned user or a manager can toggle completion
    if (task.assignedToId !== sessionUser.id && !isManager(sessionUser.role)) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    const points = task.activity ? task.activity.defaultPoints : (task.points ?? 0)
    const result = await prisma.$transaction(tx =>
      isCompleted ? completeTask(tx, task, points) : reopenTask(tx, task))
    const updatedTask = await prisma.userTask.findUnique({ where: { id: task.id }, include: TASK_INCLUDE })
    // Someone else, or a second tap, already put the task in this state
    if (!result) return res.status(200).json({ task: updatedTask, bonusGranted: false })
    const { bonusGranted } = result

    await notifyOnBehalf({
      actor: sessionUser,
      target: task.assignedTo || { id: task.assignedToId },
      kind: isCompleted ? 'TASK_COMPLETED' : 'TASK_UNCOMPLETED',
      subject: task.title,
      points: isCompleted ? points : 0,
      bonusPoints: bonusGranted ? TASKS_BONUS_POINTS : 0,
    })

    return res.status(200).json({ task: updatedTask, bonusGranted })
  }

  // ── DELETE: delete a task ─────────────────────────────────────────────────
  if (req.method === 'DELETE') {
    const { id } = req.query

    if (!id) return res.status(400).json({ error: 'Task id is required' })

    const task = await prisma.userTask.findUnique({ where: { id: id as string } })
    if (!task) return res.status(404).json({ error: 'Task not found' })
    if (task.householdId !== sessionUser.householdId) return res.status(403).json({ error: 'Forbidden' })

    // Managers can delete any task; any user can cancel/delete tasks assigned to them
    if (!isManager(sessionUser.role) && task.assignedToId !== sessionUser.id) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    await prisma.userTask.delete({ where: { id: id as string } })
    return res.status(200).json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}
