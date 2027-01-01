/**
 * Completion events used to name their task only inside the metadata JSON, and reopening a
 * task did not remove them. Link each completed task to its newest completion event, and each
 * completed task given by a manager to the bonus it earned, so reopening takes both back.
 * Older duplicate events are left alone: those points may already have been converted to money.
 */
module.exports = {
  description: 'Link completed tasks to the events that paid for them',

  async up(prisma) {
    const completed = await prisma.userTask.findMany({
      where: { isCompleted: true },
      select: { id: true, assignedById: true, assignedToId: true, householdId: true },
    })
    const taskIds = new Set(completed.map(t => t.id))

    const events = await prisma.event.findMany({
      where: { metadata: { contains: '"source":"task"' } },
      orderBy: { occurredAt: 'desc' },
      select: { id: true, metadata: true, userTaskId: true },
    })
    const linked = new Set(events.map(e => e.userTaskId).filter(Boolean))
    for (const event of events) {
      let taskId
      try { taskId = JSON.parse(event.metadata).taskId } catch { continue }
      if (event.userTaskId || !taskIds.has(taskId) || linked.has(taskId)) continue
      linked.add(taskId)
      await prisma.event.update({ where: { id: event.id }, data: { userTaskId: taskId } })
    }

    const bonuses = await prisma.event.findMany({
      where: { eventType: 'BONUS_TASKS_COMPLETED' },
      orderBy: { occurredAt: 'asc' },
      select: { id: true, recordedById: true, householdId: true, occurredAt: true },
    })
    for (const bonus of bonuses) {
      await prisma.userTask.updateMany({
        where: {
          assignedToId: bonus.recordedById,
          householdId: bonus.householdId,
          NOT: { assignedById: bonus.recordedById },
          isCompleted: true,
          bonusEventId: null,
          // The bonus was written moments after the completion that earned it
          completedAt: { lte: new Date(new Date(bonus.occurredAt).getTime() + 5000) },
        },
        data: { bonusEventId: bonus.id },
      })
    }
  },

  async validate(prisma) {
    // userTaskId is unique at the database level; check that the links point at real tasks' events
    const rows = await prisma.event.findMany({
      where: { userTaskId: { not: null } },
      select: { id: true, userTaskId: true, metadata: true },
    })
    const wrong = rows.filter(r => !r.metadata || !r.metadata.includes(r.userTaskId))
    if (wrong.length > 0) throw new Error(`${wrong.length} events are linked to the wrong task`)
  },
}
