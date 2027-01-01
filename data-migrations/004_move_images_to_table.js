/**
 * Photos and custom icons were stored as base64 text inside Event.metadata and the icon
 * columns, so every list downloaded all of them. Move each one to StoredImage and keep its URL.
 * Each row is moved in its own transaction, and a moved row no longer matches the queries below.
 */
const DATA_URI = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+=*)$/

async function move(prisma, householdId, value, updateRow) {
  const match = typeof value === 'string' && DATA_URI.exec(value)
  if (!match || !householdId) return
  await prisma.$transaction(async tx => {
    const image = await tx.storedImage.create({
      data: { householdId, contentType: match[1], data: Buffer.from(match[2], 'base64') },
      select: { id: true },
    })
    await updateRow(tx, `/api/image?id=${image.id}`)
  })
}

module.exports = {
  description: 'Move photos and custom icons out of the rows that list them',

  async up(prisma) {
    // Ids first, then one row at a time: the machine has 512 MB and the photos may not fit at once
    const events = await prisma.event.findMany({ where: { metadata: { contains: 'data:image/' } }, select: { id: true } })
    for (const { id } of events) {
      const event = await prisma.event.findUnique({ where: { id }, select: { householdId: true, metadata: true } })
      let meta
      try { meta = JSON.parse(event.metadata) } catch { continue }
      await move(prisma, event.householdId, meta?.photo, (tx, photo) =>
        tx.event.update({ where: { id }, data: { metadata: JSON.stringify({ ...meta, photo }) } }))
    }

    const categories = await prisma.category.findMany({ where: { icon: { startsWith: 'data:image/' } } })
    for (const { id, householdId, icon } of categories) {
      await move(prisma, householdId, icon, (tx, url) => tx.category.update({ where: { id }, data: { icon: url } }))
    }

    const activities = await prisma.activity.findMany({
      where: { icon: { startsWith: 'data:image/' } },
      select: { id: true, icon: true, category: { select: { householdId: true } } },
    })
    for (const { id, icon, category } of activities) {
      await move(prisma, category.householdId, icon, (tx, url) => tx.activity.update({ where: { id }, data: { icon: url } }))
    }
  },

  async validate(prisma) {
    // Runs on every start. A row that could not be moved still displays, so it must not stop the server.
    await prisma.storedImage.count()
  },
}
