import { beforeEach, describe, expect, it } from 'vitest'
import { call, createFamily, db, Family } from './harness'
import { localDate, localMidnight, startOfLocalDay } from '@/lib/localTime'
import { calcNextPayAt, processDuePayments } from '@/lib/recurringPayments'
import { parseAmount } from '@/lib/money'
import { computeStreakForUser } from '@/lib/rulesEngine'
import events from '@/pages/api/events'
import myTasks from '@/pages/api/my-tasks'
import activities from '@/pages/api/activities'
import categories from '@/pages/api/categories'
import resetDefaults from '@/pages/api/reset-defaults'
import walletRequest from '@/pages/api/wallet/request/index'
import reviewRequest from '@/pages/api/wallet/request/[id]'
import updateRecurring from '@/pages/api/household/recurring-payments/[id]'
import linkTaskEvents from '@/data-migrations/003_link_task_events.js'

let f: Family
beforeEach(async () => { f = await createFamily('points') })

const five = <T,>(fn: () => Promise<T>) => Promise.all(Array.from({ length: 5 }, fn))
const points = async (userId: string) =>
  (await db.event.aggregate({ where: { recordedById: userId }, _sum: { points: true } }))._sum.points ?? 0
const balance = async (userId: string) => ((await db.wallet.findUnique({ where: { userId } }))?.balanceAgorot ?? 0) / 100
const DAY = 24 * 60 * 60_000

describe('recording an activity', () => {
  const record = (as: string, body: any) =>
    call(events, 'POST', { as, body: { eventType: 'ACTIVITY_COMPLETED', recordedById: f.member.id, activityId: f.activity.id, ...body } })

  it('gives a member the points the activity is set to, whatever they ask for', async () => {
    expect((await record(f.member.id, { points: 5000 })).data.points).toBe(50)
  })

  it('lets a manager choose the points', async () => {
    expect((await record(f.manager.id, { points: 80 })).data.points).toBe(80)
  })

  it('refuses a member who records points without an activity', async () => {
    const { status } = await record(f.member.id, { activityId: undefined, points: 10 })
    expect([status, await points(f.member.id)]).toEqual([403, 0])
  })

  it('counts a daily activity once, even with parallel taps or a faked day', async () => {
    const codes = (await five(() => record(f.member.id, {}))).map(r => r.status).sort()
    expect(codes).toEqual([200, 409, 409, 409, 409])
    const old = new Date(Date.now() - 3 * DAY).toISOString()
    expect((await record(f.member.id, { occurredAt: old, dayStart: old, dayEnd: old })).status).toBe(409)
    expect(await points(f.member.id)).toBe(50)
  })

  it('lets a manager fill in a past day, but not a future one', async () => {
    await record(f.member.id, {})
    expect((await record(f.manager.id, { occurredAt: new Date(Date.now() - 2 * DAY) })).status).toBe(200)
    expect((await record(f.manager.id, { occurredAt: new Date(Date.now() + 2 * DAY) })).status).toBe(400)
    expect((await record(f.manager.id, { occurredAt: 'nonsense' })).status).toBe(400)
  })
})

describe('tasks', () => {
  const give = (data = {}) => db.userTask.create({
    data: { title: 't', activityId: f.activity.id, assignedById: f.manager.id, assignedToId: f.member.id, householdId: f.household.id, ...data },
  })
  const set = (id: string, isCompleted: boolean) => call(myTasks, 'PUT', { as: f.member.id, body: { id, isCompleted } })

  it('pays once however often the task is toggled', async () => {
    const task = await give({ assignedById: f.member.id })
    for (const done of [true, false, true, false, true, true]) expect((await set(task.id, done)).status).toBe(200)
    expect(await points(f.member.id)).toBe(50)
    await set(task.id, false)
    expect(await points(f.member.id)).toBe(0)
  })

  it('pays once for parallel completions', async () => {
    const task = await give()
    expect((await five(() => set(task.id, true))).map(r => r.status)).toEqual(Array(5).fill(200))
    expect(await points(f.member.id)).toBe(50 + 20)
  })

  it('pays custom points', async () => {
    const task = await give({ activityId: null, points: 30, assignedById: f.manager.id })
    await give()
    await set(task.id, true)
    expect(await points(f.member.id)).toBe(30)
  })

  it('pays the bonus when the last given task is done, once per day, and again for a later round', async () => {
    const [a, b] = [await give(), await give()]
    expect((await set(a.id, true)).data.bonusGranted).toBe(false)
    expect((await set(b.id, true)).data.bonusGranted).toBe(true)
    const sameDay = await give()
    expect((await set(sameDay.id, true)).data.bonusGranted).toBe(false)

    await db.event.updateMany({ where: { recordedById: f.member.id }, data: { occurredAt: new Date(Date.now() - 2 * DAY) } })
    const later = await give()
    expect((await set(later.id, true)).data.bonusGranted).toBe(true)
    // Reopening a task from the first round takes back only that round's bonus
    await set(a.id, false)
    expect(await db.event.count({ where: { recordedById: f.member.id, eventType: 'BONUS_TASKS_COMPLETED' } })).toBe(1)
  })

  it('gives no bonus for self-assigned tasks', async () => {
    const task = await give({ assignedById: f.member.id })
    expect((await set(task.id, true)).data.bonusGranted).toBe(false)
  })

  it('links tasks completed before the upgrade, so reopening takes their points back', async () => {
    const at = new Date(Date.now() - DAY)
    const task = await give({ isCompleted: true, completedAt: at })
    const legacy = (occurredAt: Date) => db.event.create({
      data: { eventType: 'ACTIVITY_COMPLETED', recordedById: f.member.id, householdId: f.household.id, points: 50, occurredAt, metadata: JSON.stringify({ source: 'task', taskId: task.id }) },
    })
    await legacy(new Date(at.getTime() - 1000))
    await legacy(at)
    await db.event.create({ data: { eventType: 'BONUS_TASKS_COMPLETED', recordedById: f.member.id, householdId: f.household.id, points: 20, occurredAt: at } })

    await linkTaskEvents.up(db)
    await linkTaskEvents.up(db)
    await linkTaskEvents.validate(db)
    await set(task.id, false)
    expect(await points(f.member.id)).toBe(50) // only the older duplicate is left
  })
})

describe('removing activities', () => {
  beforeEach(async () => {
    await db.event.create({ data: { eventType: 'ACTIVITY_COMPLETED', recordedById: f.member.id, householdId: f.household.id, activityId: f.activity.id, points: 50 } })
  })
  const visible = async () => {
    const { data } = await call(categories, 'GET', { as: f.manager.id, query: { includeInactive: 'true' } })
    return data.flatMap((c: any) => c.activities.map((a: any) => a.id))
  }

  it('deleting an activity hides it and keeps the points', async () => {
    expect((await call(activities, 'DELETE', { as: f.manager.id, query: { id: f.activity.id } })).status).toBe(200)
    expect(await visible()).toEqual([])
    expect(await points(f.member.id)).toBe(50)
    const again = await call(events, 'POST', { as: f.member.id, body: { eventType: 'X', recordedById: f.member.id, activityId: f.activity.id } })
    expect(again.status).toBe(400)
  })

  it('deleting a category keeps the points', async () => {
    const { data } = await call(categories, 'DELETE', { as: f.manager.id, query: { id: f.category.id } })
    expect(data).toEqual({ ok: true, activitiesDeleted: 1 })
    expect([await visible(), await points(f.member.id)]).toEqual([[], 50])
  })

  it('resetting to defaults works repeatedly and keeps the points', async () => {
    expect((await call(resetDefaults, 'POST', { as: f.member.id })).status).toBe(403)
    for (let i = 0; i < 2; i++) expect((await call(resetDefaults, 'POST', { as: f.manager.id, body: { lang: 'he' } })).status).toBe(200)
    const ids = await visible()
    expect(ids.length).toBe(20)
    expect(ids).not.toContain(f.activity.id)
    expect(await points(f.member.id)).toBe(50)
  })
})

describe('recurring payments', () => {
  const schedule = (data = {}) => db.recurringPayment.create({
    data: { householdId: f.household.id, userId: f.member.id, amount: 10, cycleType: 'WEEKLY', payDay: 1, createdById: f.manager.id, nextPayAt: new Date(Date.now() - 22 * DAY), ...data },
  })

  it('pays every missed week, exactly once under parallel runs', async () => {
    const p = await schedule()
    await five(() => processDuePayments())
    const after = await db.recurringPayment.findUniqueOrThrow({ where: { id: p.id } })
    const paid = await db.walletTransaction.count({ where: { wallet: { userId: f.member.id } } })
    expect([4, 5]).toContain(paid) // 22 days back spans 3 or 4 more Mondays
    expect(await balance(f.member.id)).toBe(paid * 10)
    expect(after.nextPayAt.getTime()).toBeGreaterThan(Date.now())
  })

  it('stops paying someone who left the family', async () => {
    const other = await createFamily('other')
    const p = await schedule({ userId: other.member.id })
    await processDuePayments()
    expect(await balance(other.member.id)).toBe(0)
    expect((await db.recurringPayment.findUniqueOrThrow({ where: { id: p.id } })).isActive).toBe(false)
  })

  it('does not pay back the time a payment was paused', async () => {
    const p = await schedule({ isActive: false })
    await call(updateRecurring, 'PUT', { as: f.manager.id, query: { id: p.id }, body: { isActive: true } })
    await processDuePayments()
    expect(await balance(f.member.id)).toBe(0)
  })

  it('follows the family calendar', () => {
    const next = (type: string, day: number, from: string) => calcNextPayAt(type, day, new Date(from)).toISOString()
    expect(next('WEEKLY', 1, '2027-01-03T22:30:00Z')).toBe('2027-01-10T22:00:00.000Z') // already Monday in Israel
    expect(next('WEEKLY', 7, '2027-01-01T10:00:00Z')).toBe('2027-01-02T22:00:00.000Z')
    expect(next('MONTHLY', 31, '2027-02-10T10:00:00Z')).toBe('2027-02-27T22:00:00.000Z')
    expect(next('MONTHLY', 31, '2027-02-27T22:00:00Z')).toBe('2027-03-30T21:00:00.000Z')
    expect(next('MONTHLY', 1, '2027-12-15T10:00:00Z')).toBe('2027-12-31T22:00:00.000Z')
  })
})

describe('money requests', () => {
  const ask = async (amount: unknown) => call(walletRequest, 'POST', { as: f.member.id, body: { amount } })
  const review = (id: string, action: string) => call(reviewRequest, 'PUT', { as: f.manager.id, query: { id }, body: { action } })

  it('pays an approved request once', async () => {
    const { data } = await ask(12.5)
    const codes = (await five(() => review(data.id, 'APPROVE'))).map(r => r.status).sort()
    expect(codes).toEqual([200, 409, 409, 409, 409])
    expect((await review(data.id, 'DENY')).status).toBe(409)
    expect(await balance(f.member.id)).toBe(12.5)
    expect(await db.walletTransaction.count({ where: { wallet: { userId: f.member.id } } })).toBe(1)
  })

  it('rejects amounts that are not money', async () => {
    for (const bad of ['Infinity', 'abc', -5, 0, 1e9, null, [5]]) expect((await ask(bad)).status).toBe(400)
    expect(parseAmount('0.1')).toBe(0.1)
    expect(parseAmount(0.1 + 0.2)).toBe(0.3)
  })
})

describe('family time', () => {
  it('starts the day at midnight in Israel, across clock changes', () => {
    expect(localDate(new Date('2027-01-01T22:30:00Z'))).toBe('2027-01-02')
    expect(startOfLocalDay(0, new Date('2027-01-01T22:30:00Z')).toISOString()).toBe('2027-01-01T22:00:00.000Z')
    expect(localMidnight(2027, 3, 26).toISOString()).toBe('2027-03-25T22:00:00.000Z')
    expect(localMidnight(2027, 3, 27).toISOString()).toBe('2027-03-26T21:00:00.000Z')
    expect(localMidnight(2027, 10, 31).toISOString()).toBe('2027-10-30T21:00:00.000Z')
    expect(localMidnight(2027, 11, 1).toISOString()).toBe('2027-10-31T22:00:00.000Z')
  })

  it('counts consecutive days, and today may still be empty', async () => {
    const on = (daysAgo: number) => db.event.create({
      data: { eventType: 'X', recordedById: f.member.id, householdId: f.household.id, activityId: f.activity.id, occurredAt: new Date(startOfLocalDay(-daysAgo).getTime() + 1000) },
    })
    expect(await computeStreakForUser(f.member.id, f.household.id)).toBe(0)
    await on(1); await on(2); await on(4)
    expect(await computeStreakForUser(f.member.id, f.household.id)).toBe(2)
    await on(0)
    expect(await computeStreakForUser(f.member.id, f.household.id)).toBe(3)
  })
})
