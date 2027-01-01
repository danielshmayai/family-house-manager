import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { getSessionUser, isManager } from '../../lib/apiAuth'
import { notifyManagers, notifyOnBehalf } from '../../lib/notify'
import { completeTask, reopenTask, TASKS_BONUS_POINTS } from '../../lib/userTasks'

const TASK_INCLUDE = {
  assignedBy: { select: { id: true, name: true, role: true } },
  assignedTo: { select: { id: true, name: true } },
  activity: { select: { id: true, name: true, icon: true, defaultPoints: true } }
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
        activity: { select: { id: true, defaultPoints: true, requiresApproval: true } }
      }
    })
    if (!task) return res.status(404).json({ error: 'Task not found' })
    if (task.householdId !== sessionUser.householdId) return res.status(403).json({ error: 'Forbidden' })

    // Only the assigned user or a manager can toggle completion
    if (task.assignedToId !== sessionUser.id && !isManager(sessionUser.role)) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    const points = task.activity ? task.activity.defaultPoints : (task.points ?? 0)
    const needsApproval = !!task.activity?.requiresApproval && !isManager(sessionUser.role)
    const result = await prisma.$transaction(tx =>
      isCompleted ? completeTask(tx, task, points, needsApproval) : reopenTask(tx, task))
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

    if (isCompleted && needsApproval) {
      await notifyManagers(sessionUser, { kind: 'APPROVAL_REQUESTED', subject: task.title, points })
    }

    return res.status(200).json({ task: updatedTask, bonusGranted, needsApproval: !!isCompleted && needsApproval })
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
