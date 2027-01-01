import { expect, it } from 'vitest'
import { db } from './harness'
import migration from '@/data-migrations/002_revoke_exposed_setup_tokens.js'

it('revokes exposed setup tokens and still validates once new ones are issued', async () => {
  const old = await db.user.create({ data: { email: 'old@m.test', setupToken: 'old', createdAt: new Date('2026-06-01') } })
  await expect(migration.validate(db)).rejects.toThrow()
  await migration.up(db)
  expect((await db.user.findUnique({ where: { id: old.id } }))?.setupToken).toBeNull()

  // validate() runs on every server start, so later tokens must not block boot
  await db.user.create({ data: { email: 'new@m.test', setupToken: 'new', createdAt: new Date('2027-02-01') } })
  await expect(migration.validate(db)).resolves.toBeUndefined()
})
