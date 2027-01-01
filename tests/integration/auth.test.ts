import { beforeEach, describe, expect, it, vi } from 'vitest'
import { randomUUID } from 'crypto'
import bcrypt from 'bcryptjs'
import { authOptions } from '@/lib/auth'
import { POST as forgot } from '@/app/api/auth/forgot-password/route'
import { POST as reset } from '@/app/api/auth/reset-password/route'
import { clientIp } from '@/lib/rateLimit'
import { call, db } from './harness'

vi.mock('@/lib/email', () => ({ sendPasswordResetEmail: vi.fn(), sendApprovalRequestEmail: vi.fn(), emailConfigured: true }))

const authorize = (authOptions.providers[0] as any).options.authorize
const login = (email: string, password: string, ip: string = randomUUID()) => authorize({ email, password }, { headers: { 'fly-client-ip': ip } })
const post = async (route: any, body: any) => {
  const r = await route(new Request('http://x', { method: 'POST', headers: { 'fly-client-ip': randomUUID() }, body: JSON.stringify(body) }))
  return { status: r.status, data: await r.json() }
}

let email: string
beforeEach(async () => {
  email = `${randomUUID()}@auth.test`
  await db.user.create({ data: { email, passwordHash: await bcrypt.hash('secret1', 4) } })
})

describe('sign in', () => {
  it('accepts the right password and rejects a wrong one', async () => {
    expect(await login(email, 'secret1')).toMatchObject({ email })
    expect(await login(email, 'nope')).toBeNull()
  })

  it('blocks pending users, and says so only after a correct password', async () => {
    await db.user.update({ where: { email }, data: { approvalStatus: 'PENDING' } })
    expect(await login(email, 'nope')).toBeNull()
    await expect(login(email, 'secret1')).rejects.toThrow('PENDING_APPROVAL')
  })

  it('locks out after 10 attempts', async () => {
    for (let i = 0; i < 10; i++) await login(email, 'nope', 'same-ip')
    await expect(login(email, 'secret1', 'same-ip')).rejects.toThrow('TOO_MANY_ATTEMPTS')
  })
})

describe('password reset', () => {
  const code = async () => (await db.otpCode.findFirst({ where: { email, used: false } }))!.code

  it('works once with the emailed code', async () => {
    await post(forgot, { email })
    const body = { email, code: await code(), newPassword: 'changed1' }
    expect((await post(reset, body)).status).toBe(200)
    expect(await login(email, 'changed1')).toMatchObject({ email })
    expect((await post(reset, body)).status).toBe(400)
  })

  it('rejects a Prisma filter passed as the code', async () => {
    await post(forgot, { email })
    expect((await post(reset, { email, code: { not: 'x' }, newPassword: 'hacked1' })).status).toBe(400)
    expect(await login(email, 'secret1')).toMatchObject({ email })
  })

  it('stops guessing even from changing IPs', async () => {
    await post(forgot, { email })
    for (let i = 0; i < 10; i++) expect((await post(reset, { email, code: '000000', newPassword: 'hacked1' })).status).toBe(400)
    expect((await post(reset, { email, code: await code(), newPassword: 'hacked1' })).status).toBe(429)
  })

  it('answers the same for unknown emails', async () => {
    const known = await post(forgot, { email })
    const unknown = await post(forgot, { email: `${randomUUID()}@nobody.test` })
    expect(unknown).toEqual(known)
  })
})

describe('registration', () => {
  it('cannot take over an existing account that has no household', async () => {
    const register = (await import('@/pages/api/auth/register')).default
    const before = await db.user.findUnique({ where: { email } })
    const { status } = await call(register, 'POST', { body: { email, password: 'hacked1', name: 'Mallory' } })
    expect(status).toBe(400)
    expect(await db.user.findUnique({ where: { email } })).toEqual(before)
  })
})

describe('clientIp', () => {
  it('trusts Fly over a caller-supplied X-Forwarded-For', () => {
    expect(clientIp({ 'x-forwarded-for': '1.1.1.1', 'fly-client-ip': '2.2.2.2' })).toBe('2.2.2.2')
  })
})
