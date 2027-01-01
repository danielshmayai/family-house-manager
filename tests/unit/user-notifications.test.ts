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
    expect(text.messageHe).toContain('\u2066+10\u2069 נקודות')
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
    prismaMock.event.create.mockResolvedValue({ id: 'ev1', householdId: 'hh1', eventType: 'ACTIVITY_COMPLETED', points: 15, activity: { name: 'Laundry' } })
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
      id: 'ev1', householdId: 'hh1', eventType: 'ACTIVITY_COMPLETED', points: 15, recordedById: 'u1',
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

describe('wallet API sends notifications', () => {
  it('manager credit notifies the member with amount and new balance', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.user.findUnique.mockResolvedValue({ id: 'u1', householdId: 'hh1' })
    prismaMock.user.findMany.mockResolvedValue([{ id: 'u1', name: 'Noa' }])
    prismaMock.wallet.upsert.mockResolvedValue({ id: 'w1', balance: 70 })
    prismaMock.wallet.findUnique.mockResolvedValue({ id: 'w1', balance: 70 })
    prismaMock.walletTransaction.create.mockResolvedValue({})
    const { status } = await call('@/pages/api/wallet', 'POST', { body: { userId: 'u1', amount: 50, type: 'CREDIT', description: 'Allowance' } })
    expect(status).toBe(200)
    const [toKid] = createdFor('u1')
    expect(toKid.type).toBe('WALLET_CREDIT')
    expect(toKid.message).toBe('Dana added ₪50 to your wallet (Allowance). New balance: ₪70.')
    expect(toKid.messageHe).toContain('הוסיף/ה ₪50 לארנק שלך')
    const [toManager] = createdFor('u2')
    expect(toManager.title).toBe('Notification sent to Noa')
    expect(toManager.message).toBe(`"${toKid.message}"`)
  })

  it('manager debit notifies the member about the withdrawal', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.user.findUnique.mockResolvedValue({ id: 'u1', householdId: 'hh1' })
    prismaMock.user.findMany.mockResolvedValue([{ id: 'u1', name: 'Noa' }])
    prismaMock.wallet.upsert.mockResolvedValue({ id: 'w1', balance: -5.5 })
    prismaMock.wallet.findUnique.mockResolvedValue({ id: 'w1', balance: -5.5 })
    prismaMock.walletTransaction.create.mockResolvedValue({})
    await call('@/pages/api/wallet', 'POST', { body: { userId: 'u1', amount: 20.5, type: 'DEBIT' } })
    const [toKid] = createdFor('u1')
    expect(toKid.type).toBe('WALLET_DEBIT')
    expect(toKid.message).toBe('Dana withdrew ₪20.50 from your wallet. New balance: -₪5.50.')
  })

  it('manager adjusting their own wallet sends nothing', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.user.findUnique.mockResolvedValue({ id: 'u2', householdId: 'hh1' })
    prismaMock.wallet.upsert.mockResolvedValue({ id: 'w2', balance: 10 })
    prismaMock.wallet.findUnique.mockResolvedValue({ id: 'w2', balance: 10 })
    prismaMock.walletTransaction.create.mockResolvedValue({})
    await call('@/pages/api/wallet', 'POST', { body: { userId: 'u2', amount: 10, type: 'CREDIT' } })
    expect(prismaMock.notification.create).not.toHaveBeenCalled()
  })

  it('member money request notifies every manager and confirms to the member once', async () => {
    mockGetSessionUser.mockResolvedValue(KID)
    prismaMock.walletRequest.create.mockResolvedValue({ id: 'r1' })
    prismaMock.user.findMany.mockResolvedValue([{ id: 'u2', name: 'Dana' }, { id: 'u3', name: 'Avi' }])
    const { status } = await call('@/pages/api/wallet/request/index', 'POST', { body: { amount: 30, description: 'Movie' } })
    expect(status).toBe(201)
    expect(createdFor('u2')[0].type).toBe('WALLET_REQUEST_CREATED')
    expect(createdFor('u3')[0].message).toBe('Noa is requesting ₪30 (Movie).')
    const confirmations = createdFor('u1')
    expect(confirmations).toHaveLength(1)
    expect(confirmations[0].title).toBe('Notification sent to Dana, Avi')
  })

  it('approving a request notifies the member', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.walletRequest.findUnique.mockResolvedValue({ id: 'r1', userId: 'u1', householdId: 'hh1', amount: 30, description: 'Movie', status: 'PENDING' })
    prismaMock.wallet.upsert.mockResolvedValue({ id: 'w1' })
    prismaMock.wallet.findUnique.mockResolvedValue({ id: 'w1', balance: 30 })
    prismaMock.$transaction.mockResolvedValue([])
    prismaMock.user.findMany.mockResolvedValue([{ id: 'u1', name: 'Noa' }])
    const { status } = await call('@/pages/api/wallet/request/[id]', 'PUT', { query: { id: 'r1' }, body: { action: 'APPROVE' } })
    expect(status).toBe(200)
    expect(createdFor('u1')[0].type).toBe('WALLET_REQUEST_APPROVED')
    expect(createdFor('u1')[0].message).toContain('approved your request for ₪30 (Movie)')
  })

  it('denying a request notifies the member', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.walletRequest.findUnique.mockResolvedValue({ id: 'r1', userId: 'u1', householdId: 'hh1', amount: 30, description: null, status: 'PENDING' })
    prismaMock.walletRequest.update.mockResolvedValue({})
    prismaMock.user.findMany.mockResolvedValue([{ id: 'u1', name: 'Noa' }])
    await call('@/pages/api/wallet/request/[id]', 'PUT', { query: { id: 'r1' }, body: { action: 'DENY' } })
    expect(createdFor('u1')[0].message).toBe('Dana declined your request for ₪30.')
  })

  it('cancelling a credit transaction tells the member the balance went down', async () => {
    mockGetSessionUser.mockResolvedValue(MANAGER)
    prismaMock.walletTransaction.findUnique.mockResolvedValue({
      id: 'tx1', walletId: 'w1', amount: 50, type: 'CREDIT', description: null,
      wallet: { user: { id: 'u1', householdId: 'hh1' } },
    })
    prismaMock.$transaction.mockResolvedValue([{ id: 'w1', balance: 20 }, {}])
    prismaMock.user.findMany.mockResolvedValue([{ id: 'u1', name: 'Noa' }])
    const { status } = await call('@/pages/api/wallet/transaction/[id]', 'DELETE', { query: { id: 'tx1' } })
    expect(status).toBe(200)
    expect(createdFor('u1')[0].type).toBe('WALLET_TX_CANCELLED')
    expect(createdFor('u1')[0].message).toContain('Balance change: -₪50')
  })
})
