import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMocks } from 'node-mocks-http'
import { createPrismaMock } from '../helpers/prisma-mock'

let prismaMock: ReturnType<typeof createPrismaMock>

vi.mock('@/lib/prisma', () => ({ default: {} }))
vi.mock('@/lib/rateLimit', () => ({ rateLimit: () => false }))
vi.mock('@/lib/apiAuth', () => ({
  getSessionUser: vi.fn(),
  verifyHouseholdAccess: vi.fn().mockResolvedValue(true),
  isManager: (role: string) => role === 'ADMIN' || role === 'MANAGER',
}))

import { getSessionUser, verifyHouseholdAccess } from '@/lib/apiAuth'
import { buildOnBehalfText, notifyOnBehalf } from '@/lib/notify'
const mockGetSessionUser = getSessionUser as ReturnType<typeof vi.fn>

const KID     = { id: 'u1', email: 'kid@x.com', name: 'Noa', householdId: 'hh1', role: 'MEMBER' }
const MANAGER = { id: 'u2', email: 'mom@x.com', name: 'Dana', householdId: 'hh1', role: 'MANAGER' }

beforeEach(async () => {
  prismaMock = createPrismaMock()
  const prismaModule = await import('@/lib/prisma')
  Object.assign(prismaModule.default, prismaMock)
  vi.clearAllMocks()
  vi.mocked(verifyHouseholdAccess).mockResolvedValue(true)
})

async function call(path: string, method: string, opts: { query?: any; body?: any } = {}) {
  const { req, res } = createMocks({ method: method as any, query: opts.query ?? {}, body: opts.body ?? {} })
  const { default: handler } = await import(path)
  await handler(req as any, res as any)
  return { status: res._getStatusCode(), data: res._getJSONData() }
}

function createdFor(userId: string) {
  return prismaMock.notification.create.mock.calls
    .map((c: any[]) => c[0].data)
    .filter((d: any) => d.userId === userId)
}

describe('lib/notify', () => {
  it('builds bilingual text with points', () => {
    const text = buildOnBehalfText({ actor: MANAGER, target: KID, kind: 'POINTS_ADDED', subject: 'Dishes', points: 10 })
    expect(text.message).toBe('Dana recorded "Dishes" for you: +10 points.')
    expect(text.messageHe).toContain('Dana')
    expect(text.messageHe).toContain('"Dishes"')
    expect(text.messageHe).toContain('10 נקודות')
  })

  it('sends target notification + actor confirmation quoting the exact message', async () => {
    await notifyOnBehalf({ actor: MANAGER, target: KID, kind: 'POINTS_REMOVED', subject: 'Dishes', points: 10 })
    const [toKid] = createdFor('u1')
    const [toManager] = createdFor('u2')
    expect(toKid.type).toBe('POINTS_REMOVED')
    expect(toManager.type).toBe('SENT_CONFIRMATION')
    expect(toManager.title).toBe('Notification sent to Noa')
    expect(toManager.message).toBe(`"${toKid.message}"`)
    expect(toManager.messageHe).toBe(`"${toKid.messageHe}"`)
  })

  it('does nothing when acting for yourself', async () => {
    await notifyOnBehalf({ actor: KID, target: KID, kind: 'POINTS_ADDED', subject: 'x', points: 1 })
    expect(prismaMock.notification.create).not.toHaveBeenCalled()
  })

  it('swallows errors so the main action still succeeds', async () => {
    prismaMock.notification.create.mockRejectedValue(new Error('db down'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(notifyOnBehalf({ actor: MANAGER, target: KID, kind: 'TASK_ASSIGNED', subject: 'x' })).resolves.toBeUndefined()
  })
})

describe('/api/user-notifications', () => {
  it('returns 401 when unauthenticated', async () => {
    mockGetSessionUser.mockResolvedValue(null)
    const { status } = await call('@/pages/api/user-notifications', 'GET')
    expect(status).toBe(401)
  })

  it('returns only the session user notifications with unread count', async () => {
    mockGetSessionUser.mockResolvedValue(KID)
    prismaMock.notification.findMany.mockResolvedValue([
      { id: 'n1', isRead: false }, { id: 'n2', isRead: true }, { id: 'n3', isRead: false },
    ])
    const { status, data } = await call('@/pages/api/user-notifications', 'GET')
    expect(status).toBe(200)
    expect(data.unreadCount).toBe(2)
    expect(prismaMock.notification.findMany.mock.calls[0][0].where).toEqual({ userId: 'u1' })
  })

  it('PATCH marks the user unread notifications as read', async () => {
    mockGetSessionUser.mockResolvedValue(KID)
    prismaMock.notification.updateMany.mockResolvedValue({ count: 2 })
    const { status } = await call('@/pages/api/user-notifications', 'PATCH', { body: {} })
    expect(status).toBe(200)
    expect(prismaMock.notification.updateMany.mock.calls[0][0].where).toEqual({ userId: 'u1', isRead: false })
  })

  it('returns 405 for other methods', async () => {
    mockGetSessionUser.mockResolvedValue(KID)
    const { status } = await call('@/pages/api/user-notifications', 'DELETE')
    expect(status).toBe(405)
  })
})

describe('events API sends notifications for actions on behalf of others', () => {
  it('manager recording points for a kid notifies both', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.user.findUnique.mockResolvedValue(KID)
    prismaMock.event.create.mockResolvedValue({ id: 'ev1', eventType: 'ACTIVITY_COMPLETED', points: 15, activity: { name: 'Laundry' } })
    const { status } = await call('@/pages/api/events', 'POST', { body: { eventType: 'ACTIVITY_COMPLETED', recordedById: 'u1', points: 15 } })
    expect(status).toBe(200)
    expect(createdFor('u1')[0].message).toBe('Dana recorded "Laundry" for you: +15 points.')
    expect(createdFor('u2')[0].type).toBe('SENT_CONFIRMATION')
  })

  it('recording for yourself sends no notifications', async () => {
    mockGetSessionUser.mockResolvedValue(KID)
    prismaMock.user.findUnique.mockResolvedValue(KID)
    prismaMock.event.create.mockResolvedValue({ id: 'ev1', eventType: 'ACTIVITY_COMPLETED', points: 5, activity: null })
    await call('@/pages/api/events', 'POST', { body: { eventType: 'ACTIVITY_COMPLETED', recordedById: 'u1' } })
    expect(prismaMock.notification.create).not.toHaveBeenCalled()
  })

  it('manager cancelling a kid event notifies about removed points', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.event.findUnique.mockResolvedValue({
      id: 'ev1', eventType: 'ACTIVITY_COMPLETED', points: 15, recordedById: 'u1',
      activity: { name: 'Laundry' }, recordedBy: { id: 'u1', name: 'Noa' },
    })
    prismaMock.event.delete.mockResolvedValue({})
    const { status } = await call('@/pages/api/events', 'DELETE', { query: { id: 'ev1' } })
    expect(status).toBe(200)
    expect(createdFor('u1')[0].type).toBe('POINTS_REMOVED')
    expect(createdFor('u1')[0].message).toContain('-15 points')
  })
})

describe('my-tasks API sends notifications', () => {
  it('assigning a task to a kid notifies both', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.user.findFirst.mockResolvedValue(KID)
    prismaMock.userTask.create.mockResolvedValue({ id: 't1', title: 'Clean room' })
    const { status } = await call('@/pages/api/my-tasks', 'POST', { body: { title: 'Clean room', assignedToId: 'u1' } })
    expect(status).toBe(201)
    expect(createdFor('u1')[0].type).toBe('TASK_ASSIGNED')
    expect(createdFor('u2')[0].title).toBe('Notification sent to Noa')
  })

  it('manager completing a kid task notifies with points', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.userTask.findUnique.mockResolvedValue({
      id: 't1', title: 'Clean room', assignedById: 'u2', assignedToId: 'u1', householdId: 'hh1',
      activityId: 'a1', activity: { id: 'a1', defaultPoints: 10 }, assignedTo: { id: 'u1', name: 'Noa' },
    })
    prismaMock.userTask.update.mockResolvedValue({ id: 't1' })
    prismaMock.event.create.mockResolvedValue({})
    prismaMock.userTask.findMany.mockResolvedValue([{ isCompleted: false }])
    const { status } = await call('@/pages/api/my-tasks', 'PUT', { body: { id: 't1', isCompleted: true } })
    expect(status).toBe(200)
    expect(createdFor('u1')[0].type).toBe('TASK_COMPLETED')
    expect(createdFor('u1')[0].message).toContain('+10 points')
  })
})
