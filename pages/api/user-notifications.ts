import type { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { getSessionUser } from '../../lib/apiAuth'
import { withLogging } from '../../lib/withLogging'

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const sessionUser = await getSessionUser(req, res)
  if (!sessionUser?.id) return res.status(401).json({ error: 'Unauthorized' })

  try {
    if (req.method === 'GET') {
      const notifications = await prisma.notification.findMany({
        where: { userId: sessionUser.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      })
      const unreadCount = notifications.filter((n: { isRead: boolean }) => !n.isRead).length
      return res.status(200).json({ notifications, unreadCount })
    }

    if (req.method === 'PATCH') {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : null
      await prisma.notification.updateMany({
        where: { userId: sessionUser.id, isRead: false, ...(ids ? { id: { in: ids } } : {}) },
        data: { isRead: true },
      })
      return res.status(200).json({ success: true })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (err) {
    console.error('user-notifications error', err)
    return res.status(500).json({ error: 'server error' })
  }
}

export default withLogging(handler)
