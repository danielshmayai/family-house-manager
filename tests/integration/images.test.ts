import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMocks } from 'node-mocks-http'
import { getServerSession } from 'next-auth'
import { call, createFamily, db, Family } from './harness'
import events from '@/pages/api/events'
import activities from '@/pages/api/activities'
import imageApi from '@/pages/api/image'
import moveImages from '@/data-migrations/004_move_images_to_table.js'

const BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
const PHOTO = `data:image/jpeg;base64,${BYTES.toString('base64')}`

let f: Family
beforeEach(async () => { f = await createFamily('images') })
const idOf = (url: string) => url.split('id=')[1]
const record = (metadata: any) => call(events, 'POST', {
  as: f.member.id, body: { eventType: 'X', recordedById: f.member.id, activityId: f.activity.id, metadata },
})

describe('photos', () => {
  it('are stored apart from the event and served byte for byte', async () => {
    await db.activity.update({ where: { id: f.activity.id }, data: { requiresPhoto: true, requiresNote: true } })
    expect((await record(JSON.stringify({ note: 'done' }))).status).toBe(400)
    expect((await record(JSON.stringify({ photo: PHOTO }))).status).toBe(400)

    const { status, data } = await record(JSON.stringify({ note: 'done', photo: PHOTO }))
    const meta = JSON.parse(data.metadata)
    expect([status, meta.note]).toEqual([200, 'done'])
    expect(meta.photo).toMatch(/^\/api\/image\?id=/)

    const { req, res } = createMocks({ method: 'GET', query: { id: idOf(meta.photo) } })
    vi.mocked(getServerSession).mockResolvedValueOnce({ user: { id: f.manager.id } })
    await (imageApi as any)(req, res)
    expect(res._getHeaders()['content-type']).toBe('image/jpeg')
    expect(Buffer.compare(res._getData(), BYTES)).toBe(0)
  })

  it('are hidden from other families and deleted with the event', async () => {
    const { data } = await record({ photo: PHOTO })
    const id = idOf(JSON.parse(data.metadata).photo)
    const other = await createFamily('nosy')
    expect((await call(imageApi, 'GET', { as: other.admin.id, query: { id } })).status).toBe(404)
    await call(events, 'DELETE', { as: f.member.id, query: { id: data.id } })
    expect(await db.storedImage.findUnique({ where: { id } })).toBeNull()
  })

  it('must be real images', async () => {
    for (const photo of ['data:text/html;base64,PHNjcmlwdD4=', 'https://tracker.test/x.png', 7]) {
      expect((await record({ photo })).status).toBe(400)
    }
  })
})

it('custom icons become image URLs, and emoji stay', async () => {
  const icon = async (value: string) =>
    (await call(activities, 'PUT', { as: f.manager.id, body: { id: f.activity.id, icon: value } })).data.icon
  expect(await icon(PHOTO)).toMatch(/^\/api\/image\?id=/)
  expect(await icon('🧹')).toBe('🧹')
})

it('moves existing images once and leaves everything else alone', async () => {
  const event = (metadata: string | null) => db.event.create({
    data: { eventType: 'X', recordedById: f.member.id, householdId: f.household.id, metadata },
  })
  const [withPhoto, plain] = [await event(JSON.stringify({ note: 'n', photo: PHOTO })), await event('not json data:image/png')]
  await db.category.update({ where: { id: f.category.id }, data: { icon: PHOTO } })
  await db.activity.update({ where: { id: f.activity.id }, data: { icon: PHOTO } })

  await moveImages.up(db)
  const count = await db.storedImage.count({ where: { householdId: f.household.id } })
  await moveImages.up(db)
  await moveImages.validate(db)
  expect([count, await db.storedImage.count({ where: { householdId: f.household.id } })]).toEqual([3, 3])

  const meta = JSON.parse((await db.event.findUniqueOrThrow({ where: { id: withPhoto.id } })).metadata!)
  expect(meta.note).toBe('n')
  const image = await db.storedImage.findUniqueOrThrow({ where: { id: idOf(meta.photo) } })
  expect(Buffer.compare(Buffer.from(image.data), BYTES)).toBe(0)
  expect((await db.event.findUniqueOrThrow({ where: { id: plain.id } })).metadata).toBe('not json data:image/png')
  expect((await db.category.findUniqueOrThrow({ where: { id: f.category.id } })).icon).toMatch(/^\/api\/image/)
})
