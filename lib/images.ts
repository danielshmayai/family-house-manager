import type { Prisma } from '@prisma/client'

const DATA_URI = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+=*)$/
const IMAGE_URL = '/api/image?id='

export function isStorableImage(value: unknown): value is string {
  return typeof value === 'string' && DATA_URI.test(value)
}

/** Saves an uploaded data URI and returns its URL. Anything else, such as an emoji, is returned as is. */
export async function storeImage<T>(tx: Prisma.TransactionClient, householdId: string, value: T): Promise<T | string> {
  const match = typeof value === 'string' ? DATA_URI.exec(value) : null
  if (!match) return value
  const image = await tx.storedImage.create({
    data: { householdId, contentType: match[1], data: Buffer.from(match[2], 'base64') },
    select: { id: true },
  })
  return IMAGE_URL + image.id
}

function imageIdFromUrl(url: unknown): string | null {
  return typeof url === 'string' && url.startsWith(IMAGE_URL) ? url.slice(IMAGE_URL.length) : null
}

/** Event metadata as an object. Text that is not a JSON object is kept as a note. */
export function parseMetadata(value: unknown): Record<string, unknown> | null {
  if (!value) return null
  if (typeof value === 'object') return { ...value }
  try {
    const parsed = JSON.parse(String(value))
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
  } catch { /* plain text */ }
  return { note: String(value) }
}

export async function deleteEventPhoto(
  tx: Prisma.TransactionClient,
  event: { metadata: string | null; householdId: string },
): Promise<void> {
  const id = imageIdFromUrl(parseMetadata(event.metadata)?.photo)
  if (id) await tx.storedImage.deleteMany({ where: { id, householdId: event.householdId } })
}
