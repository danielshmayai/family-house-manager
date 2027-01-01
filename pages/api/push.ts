import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { isPushEndpoint, pushKeys } from '../../lib/push'
import { rateLimit } from '../../lib/rateLimit'
import { HouseholdUser, withHousehold } from '../../lib/withAuth'

const isKey = (value: unknown, maxLength: number): value is string =>
  typeof value === 'string' && value.length <= maxLength && /^[\w-]+=*$/.test(value)

/** GET returns the public key a browser subscribes with. POST registers this device, DELETE removes it. */
async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  if (req.method === 'GET') return res.json({ publicKey: (await pushKeys()).publicKey })
  if (req.method !== 'POST' && req.method !== 'DELETE') return res.status(405).json({ error: 'Method not allowed' })
  if (rateLimit(req, res, { max: 20, windowMs: 60_000, keyPrefix: 'push' })) return

  const { endpoint, keys } = req.body ?? {}
  if (!isPushEndpoint(endpoint)) return res.status(400).json({ error: 'Unsupported push service' })

  if (req.method === 'DELETE') {
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } })
    return res.json({ success: true })
  }

  if (!isKey(keys?.p256dh, 120) || !isKey(keys?.auth, 40)) return res.status(400).json({ error: 'Invalid keys' })
  // A shared tablet belongs to whoever signed in last
  const device = { userId: user.id, p256dh: keys.p256dh, auth: keys.auth }
  await prisma.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...device }, update: device })
  return res.status(201).json({ success: true })
}

export default withHousehold(handler)
