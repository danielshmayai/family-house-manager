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

export function imageIdFromUrl(url: unknown): string | null {
  return typeof url === 'string' && url.startsWith(IMAGE_URL) ? url.slice(IMAGE_URL.length) : null
}
