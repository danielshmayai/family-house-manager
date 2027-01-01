import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendNotification, WebPushError } from 'web-push'
import { call, createFamily, db, Family } from './harness'
import approvals from '@/pages/api/approvals'
import convert from '@/pages/api/wallet/convert'
import events from '@/pages/api/events'
import goals from '@/pages/api/goals'
import myTasks from '@/pages/api/my-tasks'
import prizes from '@/pages/api/prizes'
import push from '@/pages/api/push'
import redemptions from '@/pages/api/prize-redemptions'
import rotations from '@/pages/api/rotations'
import { notifyOnBehalf } from '@/lib/notify'
import { spendablePointsOf } from '@/lib/points'
import { sendPush } from '@/lib/push'
import { processDueRotations } from '@/lib/rotations'

// Only delivery is faked: the keys and everything up to the network call are real
vi.mock('web-push', async original => ({ ...await original<typeof import('web-push')>(), sendNotification: vi.fn() }))

let f: Family
let other: Family
beforeEach(async () => { [f, other] = [await createFamily('feat'), await createFamily('other')] })

const points = (userId: string) => spendablePointsOf(db, f.household.id, userId)
const earn = (userId: string, amount: number) => db.event.create({
  data: { eventType: 'X', recordedById: userId, householdId: f.household.id, points: amount },
})

describe('parent approval', () => {
  beforeEach(() => db.activity.update({ where: { id: f.activity.id }, data: { requiresApproval: true } }))
  const complete = (as: string, recordedById = as) =>
    call(events, 'POST', { as, body: { eventType: 'ACTIVITY_COMPLETED', recordedById, activityId: f.activity.id, points: 999 } })
  const answer = (as: string, eventId: string, approve: unknown) =>
    call(approvals, 'POST', { as, body: { eventId, approve } })

  it('pays a member only after a manager approves, and only once', async () => {
    const { data: event } = await complete(f.member.id)
    expect([event.points, event.pendingPoints, await points(f.member.id)]).toEqual([0, 50, 0])
    expect((await complete(f.member.id)).status).toBe(409)
    expect(await db.notification.count({ where: { userId: f.admin.id, type: 'APPROVAL_REQUESTED' } })).toBe(1)
    expect((await call(approvals, 'GET', { as: f.manager.id })).data.map((e: any) => e.id)).toEqual([event.id])

    const results = await Promise.all([answer(f.manager.id, event.id, true), answer(f.admin.id, event.id, true)])
    expect(results.map(r => r.status).sort()).toEqual([200, 409])
    expect(await points(f.member.id)).toBe(50)
    expect((await call(approvals, 'GET', { as: f.manager.id })).data).toEqual([])
  })

  it('removes a rejected chore so that it can be done again', async () => {
    const { data: event } = await complete(f.member.id)
    expect((await answer(f.manager.id, event.id, false)).status).toBe(200)
    expect(await points(f.member.id)).toBe(0)
    expect((await complete(f.member.id)).status).toBe(200)
  })

  it('does not ask when a manager records it', async () => {
    expect((await complete(f.manager.id, f.member.id)).data).toMatchObject({ points: 999, pendingPoints: null })
  })

  it('also covers assigned tasks, and a rejection reopens the task', async () => {
    const { data: task } = await call(myTasks, 'POST', {
      as: f.manager.id, body: { title: 'Dishes', assignedToId: f.member.id, activityId: f.activity.id },
    })
    const done = await call(myTasks, 'PUT', { as: f.member.id, body: { id: task.id, isCompleted: true } })
    expect([done.data.needsApproval, done.data.bonusGranted, await points(f.member.id)]).toEqual([true, true, 20])

    const event = await db.event.findUniqueOrThrow({ where: { userTaskId: task.id } })
    expect((await answer(f.manager.id, event.id, false)).status).toBe(200)
    expect((await db.userTask.findUniqueOrThrow({ where: { id: task.id } })).isCompleted).toBe(false)
    expect(await points(f.member.id)).toBe(0)
  })

  it('is for managers of the same household', async () => {
    const { data: event } = await complete(f.member.id)
    expect((await answer(f.member.id, event.id, true)).status).toBe(403)
    expect((await call(approvals, 'GET', { as: f.member.id })).status).toBe(403)
    expect((await answer(other.admin.id, event.id, true)).status).toBe(404)
    expect((await answer(f.manager.id, event.id, 'yes')).status).toBe(400)
    expect(await points(f.member.id)).toBe(0)
  })
})

describe('prize store', () => {
  const addPrize = async (pointsCost: number) =>
    (await call(prizes, 'POST', { as: f.manager.id, body: { name: 'Movie night', pointsCost } })).data
  const redeem = (prizeId: string, as = f.member.id) => call(redemptions, 'POST', { as, body: { prizeId } })
  const setStatus = (as: string, id: string, status: string) => call(redemptions, 'PATCH', { as, body: { id, status } })

  it('spends points once under parallel taps, and the wallet cannot convert them again', async () => {
    await earn(f.member.id, 500)
    const prize = await addPrize(300)
    const results = await Promise.all([redeem(prize.id), redeem(prize.id)])
    expect(results.map(r => r.status).sort()).toEqual([201, 400])
    expect(await points(f.member.id)).toBe(200)
    expect((await call(convert, 'POST', { as: f.member.id, body: { points: 300 } })).status).toBe(400)
  })

  it('returns the points of a cancelled prize, but not of one already handed over', async () => {
    await earn(f.member.id, 600)
    const prize = await addPrize(300)
    const [first, second] = [(await redeem(prize.id)).data, (await redeem(prize.id)).data]
    expect((await setStatus(f.member.id, first.id, 'FULFILLED')).status).toBe(403)
    expect((await setStatus(f.manager.id, first.id, 'FULFILLED')).status).toBe(200)
    expect((await setStatus(f.member.id, first.id, 'CANCELLED')).status).toBe(409)
    expect((await setStatus(f.member.id, second.id, 'CANCELLED')).status).toBe(200)
    expect(await points(f.member.id)).toBe(300)
  })

  it('keeps what was paid when the prize is edited or deleted', async () => {
    await earn(f.member.id, 300)
    const prize = await addPrize(300)
    await redeem(prize.id)
    await call(prizes, 'PUT', { as: f.manager.id, body: { id: prize.id, name: 'New', pointsCost: 1 } })
    await call(prizes, 'DELETE', { as: f.manager.id, query: { id: prize.id } })
    const { data } = await call(prizes, 'GET', { as: f.member.id })
    expect([data.prizes.length, data.redemptions[0].prizeName, data.availablePoints]).toEqual([0, 'Movie night', 0])
  })

  it('checks roles, household and input', async () => {
    const prize = await addPrize(10)
    expect((await call(prizes, 'POST', { as: f.member.id, body: { name: 'x', pointsCost: 1 } })).status).toBe(403)
    for (const pointsCost of [0, -5, 1.5, 'abc', undefined]) {
      expect((await call(prizes, 'POST', { as: f.manager.id, body: { name: 'x', pointsCost } })).status).toBe(400)
    }
    expect((await redeem(prize.id, other.member.id)).status).toBe(404)
    expect((await call(prizes, 'DELETE', { as: other.admin.id, query: { id: prize.id } })).status).toBe(404)
    expect((await call(prizes, 'GET', { as: other.member.id })).data.prizes).toEqual([])
  })
})

describe('savings goals', () => {
  it('belong to one member and are measured against the wallet', async () => {
    await db.wallet.create({ data: { userId: f.member.id, balanceAgorot: 2550 } })
    const { status, data: goal } = await call(goals, 'POST', { as: f.member.id, body: { name: 'Bike', target: 99.9 } })
    expect([status, goal.target]).toEqual([201, 99.9])
    expect((await call(goals, 'GET', { as: f.member.id })).data).toMatchObject({ balance: 25.5, goals: [{ name: 'Bike', target: 99.9 }] })
    expect((await call(goals, 'GET', { as: f.manager.id })).data.goals).toEqual([])
    expect((await call(goals, 'DELETE', { as: f.manager.id, query: { id: goal.id } })).status).toBe(404)
    expect((await call(goals, 'DELETE', { as: f.member.id, query: { id: goal.id } })).status).toBe(200)
  })

  it('need a name and a real amount', async () => {
    for (const body of [{ name: '', target: 5 }, { name: 'x', target: -1 }, { name: 'x' }]) {
      expect((await call(goals, 'POST', { as: f.member.id, body })).status).toBe(400)
    }
  })
})

describe('chore rotation', () => {
  const create = (body = {}) => call(rotations, 'POST', {
    as: f.manager.id,
    body: { title: 'Trash', points: 5, frequency: 'DAILY', memberIds: [f.member.id, f.manager.id, f.admin.id], ...body },
  })
  const tasks = (rotationId: string) => db.userTask.findMany({ where: { rotationId }, orderBy: { createdAt: 'asc' } })

  it('starts at once, passes to the next member, and closes a turn that was not done', async () => {
    const { status, data: { id } } = await create()
    expect(status).toBe(201)
    expect((await tasks(id)).map(x => x.assignedToId)).toEqual([f.member.id])
    expect(await db.notification.count({ where: { userId: f.member.id, type: 'ROTATION_TURN' } })).toBe(1)

    expect(await processDueRotations(new Date(), id)).toBe(0)
    // Two missed days still make one new turn, even when two runs overlap
    const later = new Date(Date.now() + 2 * 86_400_000)
    const started = await Promise.all([processDueRotations(later, id), processDueRotations(later, id)])
    expect(started.sort()).toEqual([0, 1])
    expect((await tasks(id)).map(x => x.assignedToId)).toEqual([f.manager.id])
  })

  it('keeps finished turns, and skips someone who left the household', async () => {
    const { data: { id } } = await create()
    await call(myTasks, 'PUT', { as: f.member.id, body: { id: (await tasks(id))[0].id, isCompleted: true } })
    await db.user.update({ where: { id: f.manager.id }, data: { householdId: other.household.id } })
    await processDueRotations(new Date(Date.now() + 86_400_000), id)
    expect((await tasks(id)).map(x => x.assignedToId)).toEqual([f.member.id, f.admin.id])
  })

  it('pauses, and stops when its activity is deleted', async () => {
    const { data: { id } } = await create({ activityId: f.activity.id })
    await call(rotations, 'PUT', { as: f.manager.id, body: { id, isActive: false } })
    expect(await processDueRotations(new Date(Date.now() + 86_400_000), id)).toBe(0)
    await call(rotations, 'PUT', { as: f.manager.id, body: { id, isActive: true } })
    await db.activity.update({ where: { id: f.activity.id }, data: { archivedAt: new Date() } })
    expect(await processDueRotations(new Date(Date.now() + 86_400_000), id)).toBe(0)
    expect((await db.choreRotation.findUniqueOrThrow({ where: { id } })).isActive).toBe(false)
  })

  it('checks roles, household and input', async () => {
    const { data: { id } } = await create()
    expect((await call(rotations, 'GET', { as: f.member.id })).status).toBe(403)
    expect((await call(rotations, 'GET', { as: other.admin.id })).data).toEqual([])
    expect((await call(rotations, 'DELETE', { as: other.admin.id, query: { id } })).status).toBe(404)
    for (const bad of [
      { memberIds: [f.member.id] }, { memberIds: [f.member.id, other.member.id] }, { frequency: 'HOURLY' },
      { title: '' }, { points: -1 }, { weekDay: 9 }, { activityId: other.activity.id },
    ]) expect((await create(bad)).status).toBe(400)
  })
})

describe('push notifications', () => {
  const endpoint = (id: string) => `https://fcm.googleapis.com/fcm/send/${id}`
  const keys = { p256dh: 'BPk-abc_1', auth: 'xyz-1' }
  const register = (as: string, url: string) => call(push, 'POST', { as, body: { endpoint: url, keys } })

  it('moves a shared device to whoever signed in last', async () => {
    const url = endpoint(f.member.id)
    expect((await register(f.manager.id, url)).status).toBe(201)
    expect((await register(f.member.id, url)).status).toBe(201)
    expect((await db.pushSubscription.findUniqueOrThrow({ where: { endpoint: url } })).userId).toBe(f.member.id)
    await call(push, 'DELETE', { as: f.manager.id, body: { endpoint: url } })
    expect(await db.pushSubscription.count({ where: { endpoint: url } })).toBe(1)
    await call(push, 'DELETE', { as: f.member.id, body: { endpoint: url } })
    expect(await db.pushSubscription.count({ where: { endpoint: url } })).toBe(0)
  })

  it('only accepts real push services', async () => {
    for (const url of [
      'http://fcm.googleapis.com/x', 'https://localhost/x', 'https://169.254.169.254/latest', 'https://fcm.googleapis.com.evil.test/x',
      'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'nonsense', null,
    ]) expect((await register(f.member.id, url as string)).status).toBe(400)
  })

  it('keeps one key pair', async () => {
    const [a, b] = await Promise.all([call(push, 'GET', { as: f.member.id }), call(push, 'GET', { as: f.admin.id })])
    expect(a.data.publicKey).toBeTruthy()
    expect(a.data).toEqual(b.data)
  })

  it('sends in the recipient language and forgets a device that is gone', async () => {
    const send = vi.mocked(sendNotification).mockResolvedValue({} as any)
    await register(f.member.id, endpoint(f.member.id))
    await notifyOnBehalf({ actor: f.manager, target: f.member, kind: 'TASK_ASSIGNED', subject: 'Dishes' })
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1))
    expect(JSON.parse(String(send.mock.calls[0][1]))).toMatchObject({ title: 'משימה חדשה', dir: 'rtl', url: '/my-tasks' })

    vi.spyOn(console, 'error').mockImplementation(() => {})
    const text = { title: 'a', titleHe: 'b', message: 'c', messageHe: 'd', url: '/' }
    send.mockRejectedValueOnce(new Error('timeout'))
    await sendPush([f.member.id], text)
    expect(await db.pushSubscription.count({ where: { userId: f.member.id } })).toBe(1)
    send.mockRejectedValueOnce(new WebPushError('gone', 410, {} as any, '', endpoint(f.member.id)))
    await sendPush([f.member.id], text)
    expect(await db.pushSubscription.count({ where: { userId: f.member.id } })).toBe(0)
    vi.restoreAllMocks()
  })
})
