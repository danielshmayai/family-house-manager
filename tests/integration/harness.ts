import { vi } from 'vitest'
import { createMocks } from 'node-mocks-http'
import { randomUUID } from 'crypto'
import { getServerSession } from 'next-auth'
import prisma from '@/lib/prisma'

export const db = prisma as import('@prisma/client').PrismaClient

// Keyed by request, so parallel calls cannot pick up each other's session
const sessions = new WeakMap<object, string | null>()
vi.mocked(getServerSession).mockImplementation(async (...args: any[]) => {
  const id = sessions.get(args[0])
  return id ? { user: { id } } : null
})

/** Calls a pages/api handler against the real test database, signed in as `userId`. */
export async function call(
  handler: any,
  method: string,
  opts: { as?: string | null; query?: any; body?: any } = {},
): Promise<{ status: number; data: any }> {
  const { req, res } = createMocks({
    method: method as any,
    query: opts.query ?? {},
    body: opts.body ?? {},
    // A fresh IP per call keeps rate limits out of tests that are not about them
    headers: { 'fly-client-ip': randomUUID() },
  })
  sessions.set(req, opts.as ?? null)
  await handler(req, res)
  const text = res._getData()
  let data: any = text
  try { data = JSON.parse(text) } catch { /* html or empty */ }
  return { status: res._getStatusCode(), data }
}

export async function createFamily(name: string) {
  const id = `${name}-${randomUUID().slice(0, 8)}`
  const household = await db.household.create({ data: { name: id } })
  const user = (role: string, extra = {}) => db.user.create({
    data: { email: `${role}@${id}.test`.toLowerCase(), name: role, role, passwordHash: 'hash', householdId: household.id, ...extra },
  })
  const [admin, manager, member] = [await user('ADMIN'), await user('MANAGER'), await user('MEMBER')]
  const category = await db.category.create({ data: { key: `c-${id}`, name: 'Chores', householdId: household.id } })
  const activity = await db.activity.create({
    data: { key: `a-${id}`, name: 'Dishes', categoryId: category.id, defaultPoints: 50, createdById: admin.id },
  })
  return { household, admin, manager, member, category, activity }
}
export type Family = Awaited<ReturnType<typeof createFamily>>
