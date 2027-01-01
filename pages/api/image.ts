import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { HouseholdUser, withHousehold } from '../../lib/withAuth'

async function handler(req: NextApiRequest, res: NextApiResponse, { householdId }: HouseholdUser) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const image = await prisma.storedImage.findFirst({ where: { id: String(req.query.id ?? ''), householdId } })
  if (!image) return res.status(404).json({ error: 'Image not found' })

  // An image never changes under its id, and only this person's browser may keep it
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
  res.setHeader('Content-Type', image.contentType)
  return res.status(200).send(Buffer.from(image.data))
}

export default withHousehold(handler)
