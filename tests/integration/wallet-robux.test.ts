import { beforeEach, describe, expect, it } from 'vitest'
import { call, createFamily, db, Family } from './harness'
import convert from '@/pages/api/wallet/convert'
import walletApi from '@/pages/api/wallet'
import cancel from '@/pages/api/wallet/transaction/[id]'
import walletRate from '@/pages/api/household/wallet-rate'

let f: Family
const wallet = () => db.wallet.findUniqueOrThrow({ where: { userId: f.member.id }, include: { transactions: true } })
const available = async () => (await call(walletApi, 'GET', { as: f.member.id })).data.availablePoints

beforeEach(async () => {
  f = await createFamily('robux')
  await db.event.create({ data: { eventType: 'x', recordedById: f.member.id, householdId: f.household.id, points: 1000 } })
})

describe('Robux wallet against a real database', () => {
  it('new families start at 20 Robux per shekel', async () => {
    const { data } = await call(walletRate, 'GET', { as: f.member.id })
    expect(data.robuxPerNis).toBe(20)
    const res = await call(convert, 'POST', { as: f.member.id, body: { points: 300, currency: 'ROBUX' } })
    expect(res.data).toMatchObject({ robuxAdded: 60, robuxBalance: 60, balance: 0 })
    expect(await available()).toBe(700)
  })

  it('spends points once when conversions run in parallel, in either currency', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, (_, i) =>
      call(convert, 'POST', { as: f.member.id, body: { points: 600, currency: i % 2 ? 'NIS' : 'ROBUX' } })))
    expect(results.map(r => r.status).sort()).toEqual([200, 400, 400, 400, 400])
    expect((await wallet()).transactions).toHaveLength(1)
    expect(await available()).toBe(400)
  })

  it('cancelling returns the points once and leaves shekels alone, even in parallel', async () => {
    await call(convert, 'POST', { as: f.member.id, body: { points: 300 } })
    await call(convert, 'POST', { as: f.member.id, body: { points: 300, currency: 'ROBUX' } })
    const tx = (await wallet()).transactions.find(t => t.currency === 'ROBUX')!
    const results = await Promise.all([1, 2, 3].map(() => call(cancel, 'DELETE', { as: f.manager.id, query: { id: tx.id } })))
    expect(results.map(r => r.status).sort()).toEqual([200, 404, 404])
    expect(await wallet()).toMatchObject({ balanceAgorot: 300, robuxBalance: 0 })
    expect(await available()).toBe(700)
  })

  it('keeps balance and ledger equal across parallel manual adjustments', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () =>
      call(walletApi, 'POST', { as: f.manager.id, body: { userId: f.member.id, amount: 10, type: 'CREDIT', currency: 'ROBUX' } })))
    expect(results.every(r => r.status === 200)).toBe(true)
    const w = await wallet()
    expect(w.robuxBalance).toBe(50)
    expect(w.transactions).toHaveLength(5)
  })

  it.each(['Infinity', 'NaN', '10abc', 1.234, 0, -5, [5], 1_000_001])('rejects amount %j', async amount => {
    const { status } = await call(walletApi, 'POST', { as: f.manager.id, body: { userId: f.member.id, amount, type: 'CREDIT' } })
    expect(status).toBe(400)
  })

  it('a manager cannot adjust another family', async () => {
    const other = await createFamily('other')
    const { status } = await call(walletApi, 'POST', {
      as: other.manager.id, body: { userId: f.member.id, amount: 10, type: 'CREDIT', currency: 'ROBUX' },
    })
    expect(status).toBe(403)
  })
})
