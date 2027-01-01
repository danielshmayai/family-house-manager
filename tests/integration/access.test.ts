import { beforeAll, describe, expect, it } from 'vitest'
import { readdirSync } from 'fs'
import path from 'path'
import { call, createFamily, db, Family } from './harness'
import { PRODUCT_ADMIN_EMAIL } from '@/lib/productAdmin'

// Reachable without a session, on purpose. Adding an endpoint here is a security decision.
const PUBLIC_PAGES = [
  'admin/approve.ts',       // authorised by the one-time token in the link
  'admin/revoke.ts',        // same
  'auth/[...nextauth].ts',
  'auth/register.ts',
  'auth/setup.ts',          // authorised by the setup token
]
const PUBLIC_APP_ROUTES = [
  'auth/forgot-password/route.ts',
  'auth/reset-password/route.ts',
  'health/route.ts',
  'user/language/route.ts', // sets a cookie; saves to the account only when signed in
]

const list = (dir: string) =>
  (readdirSync(dir, { recursive: true }) as string[]).map(f => f.split(path.sep).join('/')).filter(f => f.endsWith('.ts')).sort()

const load = async (file: string) => (await import(path.resolve('pages/api', file))).default
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

let a: Family, b: Family
beforeAll(async () => { a = await createFamily('a'); b = await createFamily('b') })

describe('every endpoint is closed by default', () => {
  const closed = list('pages/api').filter(f => !PUBLIC_PAGES.includes(f))

  it.each(closed)('%s refuses anonymous, pending and deleted users', async file => {
    const handler = await load(file)
    const pending = await db.user.create({
      data: { email: `p-${Math.random()}@x.test`, role: 'ADMIN', approvalStatus: 'PENDING', householdId: a.household.id },
    })
    for (const as of [null, pending.id, 'deleted-user']) {
      const results = await Promise.all(METHODS.map(m => call(handler, m, { as, body: { id: a.member.id }, query: { id: a.member.id } })))
      const codes = results.map(r => r.status)
      expect(codes).toContain(401)
      expect(codes.filter(s => s !== 401 && s !== 405)).toEqual([])
    }
  })

  it('has no unreviewed App Router endpoints', () => {
    expect(list('app/api')).toEqual(PUBLIC_APP_ROUTES)
  })
})

describe('household isolation', () => {
  it('rejects requests that name another household', async () => {
    for (const file of ['users.ts', 'categories.ts', 'events.ts', 'events/today.ts', 'leaderboard.ts']) {
      const { status } = await call(await load(file), 'GET', { as: a.admin.id, query: { householdId: b.household.id } })
      expect([file, status]).toEqual([file, 403])
    }
  })

  it('only ever returns the caller\'s own household', async () => {
    const users = await call(await load('users.ts'), 'GET', { as: a.member.id })
    expect(users.data.map((u: any) => u.householdId).every((h: string) => h === a.household.id)).toBe(true)
    expect(JSON.stringify(users.data)).not.toMatch(/passwordHash|setupToken/)
    const cats = await call(await load('categories.ts'), 'GET', { as: a.member.id })
    expect(cats.data.map((c: any) => c.id)).toEqual([a.category.id])
  })

  it('an admin cannot touch another family\'s people or content', async () => {
    const users = await load('users.ts'), categories = await load('categories.ts'), activities = await load('activities.ts')
    const as = a.admin.id
    const results = await Promise.all([
      call(users, 'PUT', { as, body: { id: b.member.id, role: 'ADMIN' } }),
      call(users, 'PATCH', { as, body: { id: b.admin.id, newPassword: 'hacked1' } }),
      call(users, 'DELETE', { as, body: { id: b.member.id } }),
      call(categories, 'GET', { as, query: { id: b.category.id } }),
      call(categories, 'PUT', { as, body: { id: b.category.id, name: 'x' } }),
      call(categories, 'DELETE', { as, query: { id: b.category.id } }),
      call(activities, 'POST', { as, body: { name: 'x', categoryId: b.category.id } }),
      call(activities, 'PUT', { as, body: { id: b.activity.id, name: 'x' } }),
      call(activities, 'DELETE', { as, query: { id: b.activity.id } }),
    ])
    expect(results.map(r => r.status)).toEqual(Array(9).fill(404))
    expect(await db.user.findUnique({ where: { id: b.admin.id } })).toMatchObject({ passwordHash: 'hash' })
    expect(await db.activity.findUnique({ where: { id: b.activity.id } })).toMatchObject({ name: 'Dishes' })
  })

  it('points cannot be recorded for, or from, another family', async () => {
    const events = await load('events.ts')
    const forOther = await call(events, 'POST', { as: a.admin.id, body: { eventType: 'X', recordedById: b.member.id, points: 10 } })
    const fromOther = await call(events, 'POST', { as: a.admin.id, body: { eventType: 'X', recordedById: a.admin.id, activityId: b.activity.id } })
    const task = await call(await load('my-tasks.ts'), 'POST', { as: a.admin.id, body: { title: 't', activityId: b.activity.id } })
    expect([forOther.status, fromOther.status, task.status]).toEqual([400, 400, 400])
  })
})

describe('roles', () => {
  it('members cannot manage the household', async () => {
    const as = a.member.id
    const codes = [
      await call(await load('users.ts'), 'PUT', { as, body: { id: as, role: 'ADMIN' } }),
      await call(await load('users.ts'), 'PUT', { as, body: { id: a.manager.id, name: 'x' } }),
      await call(await load('users.ts'), 'PATCH', { as, body: { id: a.manager.id, newPassword: 'hacked1' } }),
      await call(await load('users.ts'), 'DELETE', { as, body: { id: a.manager.id } }),
      await call(await load('categories.ts'), 'POST', { as, body: { name: 'x' } }),
      await call(await load('activities.ts'), 'PUT', { as, body: { id: a.activity.id, defaultPoints: 1000 } }),
      await call(await load('households.ts'), 'POST', { as, body: { action: 'generateInvite' } }),
      await call(await load('households.ts'), 'DELETE', { as }),
    ].map(r => r.status)
    expect(codes).toEqual(Array(8).fill(403))
  })

  it('a member can rename themselves', async () => {
    const { status, data } = await call(await load('users.ts'), 'PUT', { as: a.member.id, body: { id: a.member.id, name: 'Noa' } })
    expect([status, data.name, data.role]).toEqual([200, 'Noa', 'MEMBER'])
  })

  it('a manager cannot create, edit, reset or remove an admin', async () => {
    const as = a.manager.id, users = await load('users.ts')
    const codes = [
      await call(users, 'PUT', { as, body: { id: as, role: 'ADMIN' } }),
      await call(users, 'PUT', { as, body: { id: a.admin.id, role: 'MEMBER' } }),
      await call(users, 'PATCH', { as, body: { id: a.admin.id, newPassword: 'hacked1' } }),
      await call(users, 'DELETE', { as, body: { id: a.admin.id } }),
      await call(await load('users/add-member.ts'), 'POST', { as, body: { name: 'x', email: 'x@x.test', role: 'ADMIN' } }),
    ].map(r => r.status)
    expect(codes).toEqual(Array(5).fill(403))
  })

  it('managers keep their day-to-day powers', async () => {
    const as = a.manager.id
    const extra = await db.user.create({ data: { email: 'extra@a.test', householdId: a.household.id, setupToken: 'tok' } })
    await db.event.create({ data: { eventType: 'X', recordedById: extra.id, householdId: a.household.id } })
    const users = await load('users.ts')

    const before = await call(users, 'GET', { as })
    expect(before.data.find((u: any) => u.id === extra.id).setupPending).toBe(true)
    expect((await call(users, 'PATCH', { as, body: { id: extra.id, newPassword: 'newpass1' } })).status).toBe(200)
    expect((await db.user.findUnique({ where: { id: extra.id } }))?.setupToken).toBeNull()
    expect((await call(users, 'DELETE', { as, body: { id: extra.id } })).status).toBe(200)

    const invite = await call(await load('households.ts'), 'POST', { as, body: { action: 'generateInvite', householdId: a.household.id } })
    expect(invite.data.code).toMatch(/^[0-9A-F]{8}$/)
    const cat = await call(await load('categories.ts'), 'POST', { as, body: { name: 'Garden', householdId: a.household.id } })
    const act = await call(await load('activities.ts'), 'POST', { as, body: { name: 'Water', categoryId: cat.data.id } })
    expect([cat.data.householdId, act.status]).toEqual([a.household.id, 201])
    const ev = await call(await load('events.ts'), 'POST', { as, body: { eventType: 'X', recordedById: a.member.id, activityId: a.activity.id, householdId: a.household.id } })
    expect([ev.status, ev.data.points]).toEqual([200, 50])
  })

  it('a demoted manager loses access without signing in again', async () => {
    const f = await createFamily('demoted')
    await db.user.update({ where: { id: f.manager.id }, data: { role: 'MEMBER' } })
    expect((await call(await load('categories.ts'), 'POST', { as: f.manager.id, body: { name: 'x' } })).status).toBe(403)
  })

  it('product-admin endpoints reject household admins', async () => {
    for (const file of ['admin/families.ts', 'admin/test-email.ts', 'bugs.ts']) {
      expect((await call(await load(file), 'GET', { as: a.admin.id })).status).toBe(403)
    }
    const boss = await db.user.create({ data: { email: PRODUCT_ADMIN_EMAIL } })
    expect((await call(await load('admin/families.ts'), 'GET', { as: boss.id })).status).toBe(200)
  })
})

describe('email links', () => {
  it('opening an approval link changes nothing; confirming approves', async () => {
    const approve = await load('admin/approve.ts')
    const u = await db.user.create({
      data: { email: 'new@fam.test', name: '<img src=x>', role: 'ADMIN', approvalStatus: 'PENDING', approvalToken: 'appr' },
    })
    const page = await call(approve, 'GET', { query: { token: 'appr', family: '<script>' } })
    expect(page.data).toContain('method="POST"')
    expect(page.data).not.toMatch(/<script>|<img src=x>/)
    expect((await db.user.findUnique({ where: { id: u.id } }))?.approvalStatus).toBe('PENDING')

    await call(approve, 'POST', { query: { token: 'appr', family: 'Cohen' } })
    const after = await db.user.findUnique({ where: { id: u.id }, include: { household: true } })
    expect([after?.approvalStatus, after?.household?.name]).toEqual(['APPROVED', 'Cohen'])
  })

  it('opening a revoke link deletes nothing; confirming deletes the family', async () => {
    const revoke = await load('admin/revoke.ts')
    const f = await createFamily('revoked')
    await db.household.update({ where: { id: f.household.id }, data: { revokeToken: 'rev' } })
    await call(revoke, 'GET', { query: { token: 'rev' } })
    expect(await db.household.findUnique({ where: { id: f.household.id } })).not.toBeNull()
    await call(revoke, 'POST', { query: { token: 'rev' } })
    expect(await db.household.findUnique({ where: { id: f.household.id } })).toBeNull()
  })
})
