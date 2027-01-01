import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createMocks } from 'node-mocks-http'
import { createPrismaMock } from '../helpers/prisma-mock'
import { minPointsForOneRobux, pointsToRobux } from '@/lib/robux'
import { buildOnBehalfText } from '@/lib/notify'

let prismaMock: ReturnType<typeof createPrismaMock>

vi.mock('@/lib/prisma', () => ({ default: {} }))
vi.mock('@/lib/rateLimit', () => ({ rateLimit: () => false }))
vi.mock('@/lib/apiAuth', () => ({
  getSessionUser: vi.fn(),
  verifyHouseholdAccess: vi.fn(),
  isManager: (role: string) => role === 'ADMIN' || role === 'MANAGER',
}))

import { getSessionUser, verifyHouseholdAccess } from '@/lib/apiAuth'
const session = getSessionUser as ReturnType<typeof vi.fn>
const access = verifyHouseholdAccess as ReturnType<typeof vi.fn>

const MEMBER = { id: 'u1', name: 'Alice', householdId: 'hh1', role: 'MEMBER' }
const MANAGER = { id: 'u2', name: 'Bob', householdId: 'hh1', role: 'MANAGER' }
const wallet = { id: 'w1', userId: 'u1', balanceAgorot: 500, robuxBalance: 60 }

beforeEach(async () => {
  prismaMock = createPrismaMock()
  Object.assign((await import('@/lib/prisma')).default, prismaMock)
  access.mockResolvedValue(true)
  prismaMock.wallet.upsert.mockResolvedValue(wallet)
  prismaMock.wallet.update.mockResolvedValue(wallet)
  prismaMock.wallet.findUnique.mockResolvedValue(wallet)
})

async function call(load: () => Promise<{ default: any }>, method: string, body: any = {}, query: any = {}) {
  const { req, res } = createMocks({ method: method as any, body, query })
  await (await load()).default(req, res)
  return { status: res._getStatusCode(), data: res._getJSONData() }
}
const convert = (body: any) => call(() => import('@/pages/api/wallet/convert'), 'POST', body)
const adjust = (body: any) => call(() => import('@/pages/api/wallet'), 'POST', body)
const rate = (method: string, body?: any) => call(() => import('@/pages/api/household/wallet-rate'), method, body)
const cancel = (id: string) => call(() => import('@/pages/api/wallet/transaction/[id]'), 'DELETE', {}, { id })

function setup({ earned = 1000, used = 0, pointToNisRate = 0.01, robuxPerNis = 20, min = 300 } = {}) {
  session.mockResolvedValue(MEMBER)
  prismaMock.household.findUnique.mockResolvedValue({ pointToNisRate, robuxPerNis, minPointsConversion: min })
  prismaMock.event.groupBy.mockResolvedValue([{ recordedById: 'u1', _sum: { points: earned } }])
  prismaMock.walletTransaction.groupBy.mockResolvedValue([{ createdById: 'u1', _sum: { pointsUsed: used } }])
}

describe('pointsToRobux', () => {
  it('uses 20 Robux per shekel by default values', () => expect(pointsToRobux(300, 0.01, 20)).toBe(60))
  it('rounds down', () => expect(pointsToRobux(9, 0.01, 20)).toBe(1))
  it('does not lose a Robux to float noise', () => expect(pointsToRobux(29, 0.01, 100)).toBe(29))
  it('returns 0 when disabled', () => expect(pointsToRobux(300, 0.01, 0)).toBe(0))
  it('computes the minimum points for one Robux', () => expect(minPointsForOneRobux(0.01, 20)).toBe(5))
})

describe('POST /api/wallet/convert with Robux', () => {
  it('credits only the Robux balance and records the currency', async () => {
    setup()
    const { status, data } = await convert({ points: 300, currency: 'ROBUX' })
    expect(status).toBe(200)
    expect(data).toMatchObject({ pointsUsed: 300, robuxAdded: 60, nisAdded: 0, robuxBalance: 60, balance: 5 })
    expect(prismaMock.wallet.update.mock.calls[0][0].data).toEqual({ robuxBalance: { increment: 60 } })
    expect(prismaMock.walletTransaction.create.mock.calls[0][0].data).toMatchObject({
      amount: 60, currency: 'ROBUX', type: 'POINTS_CONVERSION', pointsUsed: 300,
    })
  })

  it('still defaults to shekels when no currency is sent', async () => {
    setup()
    const { data } = await convert({ points: 300 })
    expect(data).toMatchObject({ nisAdded: 3, robuxAdded: 0 })
    expect(prismaMock.wallet.update.mock.calls[0][0].data).toEqual({ balanceAgorot: { increment: 300 } })
  })

  it('counts points already spent in either currency', async () => {
    setup({ earned: 1000, used: 800 })
    const { status, data } = await convert({ points: 300, currency: 'ROBUX' })
    expect(status).toBe(400)
    expect(data.availablePoints).toBe(200)
    expect(prismaMock.walletTransaction.groupBy.mock.calls[0][0].where).not.toHaveProperty('currency')
    expect(prismaMock.wallet.update).not.toHaveBeenCalled()
  })

  it.each([
    ['below the minimum', {}, { points: 299, currency: 'ROBUX' }, /Minimum/],
    ['Robux disabled', { robuxPerNis: 0 }, { points: 300, currency: 'ROBUX' }, /disabled/],
    ['result under 1 Robux', { min: 1 }, { points: 4, currency: 'ROBUX' }, /At least 5 points/],
    ['unknown currency', {}, { points: 300, currency: 'USD' }, /currency/],
  ])('rejects: %s', async (_name, opts, body, error) => {
    setup(opts)
    const { status, data } = await convert(body)
    expect(status).toBe(400)
    expect(data.error).toMatch(error)
    expect(prismaMock.wallet.update).not.toHaveBeenCalled()
  })
})

describe('/api/household/wallet-rate robuxPerNis', () => {
  it('returns the rate', async () => {
    setup()
    expect((await rate('GET')).data.robuxPerNis).toBe(20)
  })
  it('lets a manager change it', async () => {
    session.mockResolvedValue(MANAGER)
    prismaMock.household.update.mockResolvedValue({ pointToNisRate: 0.01, minPointsConversion: 300, robuxPerNis: 25 })
    const { status, data } = await rate('PUT', { pointToNisRate: 0.01, robuxPerNis: '25' })
    expect(status).toBe(200)
    expect(data.robuxPerNis).toBe(25)
    expect(prismaMock.household.update.mock.calls[0][0]).toMatchObject({ where: { id: 'hh1' }, data: { robuxPerNis: 25 } })
  })
  it('refuses a member', async () => {
    session.mockResolvedValue(MEMBER)
    expect((await rate('PUT', { pointToNisRate: 0.01, robuxPerNis: 25 })).status).toBe(403)
  })
  it.each([-1, '', null, 'abc', 'Infinity', 10_001])('rejects %j', async value => {
    session.mockResolvedValue(MANAGER)
    expect((await rate('PUT', { pointToNisRate: 0.01, robuxPerNis: value })).status).toBe(400)
    expect(prismaMock.household.update).not.toHaveBeenCalled()
  })
})

describe('POST /api/wallet with Robux', () => {
  const body = { userId: 'u1', amount: 40, type: 'DEBIT', currency: 'ROBUX' }
  beforeEach(() => {
    session.mockResolvedValue(MANAGER)
    prismaMock.user.findUnique.mockResolvedValue({ id: 'u1', householdId: 'hh1' })
  })
  it('withdraws from the Robux balance and notifies in Robux', async () => {
    const { status, data } = await adjust(body)
    expect(status).toBe(200)
    expect(data.robuxBalance).toBe(60)
    expect(prismaMock.wallet.upsert.mock.calls[0][0].update).toEqual({ robuxBalance: { increment: -40 } })
    expect(prismaMock.walletTransaction.create.mock.calls[0][0].data.currency).toBe('ROBUX')
    expect(prismaMock.notification.create.mock.calls[0][0].data.message).toBe('Bob withdrew 40 Robux from your wallet. New balance: 60 Robux.')
  })
  it('rejects fractional Robux', async () => expect((await adjust({ ...body, amount: 1.5 })).status).toBe(400))
  it('rejects an unknown currency', async () => expect((await adjust({ ...body, currency: 'USD' })).status).toBe(400))
  it('refuses a member', async () => {
    session.mockResolvedValue(MEMBER)
    expect((await adjust(body)).status).toBe(403)
  })
  it('refuses another household', async () => {
    access.mockResolvedValue(false)
    expect((await adjust(body)).status).toBe(403)
    expect(prismaMock.wallet.upsert).not.toHaveBeenCalled()
  })
})

describe('DELETE /api/wallet/transaction/[id] with Robux', () => {
  const tx = (householdId: string) => ({
    id: 't1', walletId: 'w1', amount: 60, currency: 'ROBUX', type: 'POINTS_CONVERSION', description: null,
    wallet: { user: { id: 'u1', householdId } },
  })
  it('reverses the Robux balance, not the shekel balance', async () => {
    session.mockResolvedValue(MANAGER)
    prismaMock.walletTransaction.findUnique.mockResolvedValue(tx('hh1'))
    prismaMock.wallet.update.mockResolvedValue({ ...wallet, robuxBalance: 0 })
    expect((await cancel('t1')).status).toBe(200)
    expect(prismaMock.wallet.update.mock.calls[0][0].data).toEqual({ robuxBalance: { increment: -60 } })
  })
  it('refuses another household', async () => {
    session.mockResolvedValue(MANAGER)
    prismaMock.walletTransaction.findUnique.mockResolvedValue(tx('hh2'))
    expect((await cancel('t1')).status).toBe(403)
    expect(prismaMock.wallet.update).not.toHaveBeenCalled()
  })
})

it('writes Hebrew Robux notifications', () => {
  const text = buildOnBehalfText({ actor: MANAGER, target: MEMBER, kind: 'WALLET_CREDIT', amount: 40, currency: 'ROBUX', balance: 100 })
  expect(text.messageHe).toContain('40 רובקס')
  expect(text.messageHe).not.toContain('₪')
})
