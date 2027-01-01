import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '@/lib/prisma'
import { storeImage } from '@/lib/images'
import { HouseholdUser, requireManager, withHousehold } from '@/lib/withAuth'

/** True when the activity's category belongs to the household; otherwise responds 404. */
async function ownsActivity(id: string, householdId: string, res: NextApiResponse): Promise<boolean> {
  const activity = await prisma.activity.findFirst({ where: { id, archivedAt: null, category: { householdId } }, select: { id: true } })
  if (activity) return true
  res.status(404).json({ error: 'Activity not found' })
  return false
}

async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  const { householdId } = user

  if (req.method !== 'GET' && !requireManager(user, res)) return

  if (req.method === 'GET') {
    try {
      const { id, categoryId, includeInactive } = req.query

      if (id) {
        const activity = await prisma.activity.findFirst({
          where: { id: String(id), category: { OR: [{ householdId }, { householdId: null }] } },
          include: { category: true }
        })
        if (!activity) return res.status(404).json({ error: 'Not found' })
        return res.status(200).json(activity)
      }

      const where: any = {
        archivedAt: null,
        category: { OR: [{ householdId }, { householdId: null }] }
      }
      if (categoryId) where.categoryId = String(categoryId)
      if (!includeInactive) where.isActive = true

      const activities = await prisma.activity.findMany({
        where,
        include: { category: true },
        orderBy: [
          { position: 'asc' },
          { createdAt: 'asc' }
        ]
      })

      return res.status(200).json(activities)
    } catch (error: any) {
      console.error('GET /api/activities error:', error)
      return res.status(500).json({ error: 'server error' })
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        key,
        categoryId,
        name,
        description,
        icon,
        defaultPoints,
        frequency,
        position,
        isActive,
        requiresNote,
        requiresPhoto,
        requiresApproval,
        config
      } = req.body

      if (!name || !categoryId) {
        return res.status(400).json({ error: 'name and categoryId are required' })
      }

      // Validate point values
      if (defaultPoints !== undefined && (defaultPoints < 1 || defaultPoints > 1000)) {
        return res.status(400).json({ error: 'defaultPoints must be between 1 and 1000' })
      }

      const category = await prisma.category.findFirst({
        where: { id: String(categoryId), householdId, archivedAt: null },
        select: { id: true }
      })
      if (!category) return res.status(404).json({ error: 'Category not found' })

      const activity = await prisma.activity.create({
        data: {
          key: key || `activity_${Date.now()}`,
          categoryId: category.id,
          name,
          description,
          icon: await storeImage(prisma, householdId, icon),
          defaultPoints: defaultPoints || 10,
          frequency: frequency || 'DAILY',
          position: position || 0,
          isActive: isActive !== undefined ? isActive : true,
          requiresNote: requiresNote || false,
          requiresPhoto: requiresPhoto || false,
          requiresApproval: requiresApproval === true,
          config: config ? JSON.stringify(config) : null,
          createdById: user.id
        },
        include: { category: true }
      })

      return res.status(201).json(activity)
    } catch (error: any) {
      console.error('POST /api/activities error:', error)
      return res.status(500).json({ error: 'server error' })
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        name,
        description,
        icon,
        defaultPoints,
        frequency,
        position,
        isActive,
        requiresNote,
        requiresPhoto,
        requiresApproval,
        config
      } = req.body

      if (!id) {
        return res.status(400).json({ error: 'id is required' })
      }

      if (defaultPoints !== undefined && (defaultPoints < 1 || defaultPoints > 1000)) {
        return res.status(400).json({ error: 'defaultPoints must be between 1 and 1000' })
      }

      if (!(await ownsActivity(String(id), householdId, res))) return

      const updateData: any = {}
      if (name !== undefined) updateData.name = name
      if (description !== undefined) updateData.description = description
      if (icon !== undefined) updateData.icon = await storeImage(prisma, householdId, icon)
      if (defaultPoints !== undefined) updateData.defaultPoints = defaultPoints
      if (frequency !== undefined) updateData.frequency = frequency
      if (position !== undefined) updateData.position = position
      if (isActive !== undefined) updateData.isActive = isActive
      if (requiresNote !== undefined) updateData.requiresNote = requiresNote
      if (requiresPhoto !== undefined) updateData.requiresPhoto = requiresPhoto
      if (requiresApproval !== undefined) updateData.requiresApproval = requiresApproval === true
      if (config !== undefined) updateData.config = JSON.stringify(config)

      const activity = await prisma.activity.update({
        where: { id: String(id) },
        data: updateData,
        include: { category: true }
      })

      return res.status(200).json(activity)
    } catch (error: any) {
      console.error('PUT /api/activities error:', error)
      return res.status(500).json({ error: 'server error' })
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query

      if (!id) {
        return res.status(400).json({ error: 'id is required' })
      }

      const activityId = String(id)
      if (!(await ownsActivity(activityId, householdId, res))) return

      // Past completions are the family's points ledger, so the activity is only hidden
      await prisma.activity.update({
        where: { id: activityId },
        data: { archivedAt: new Date(), isActive: false }
      })

      return res.status(200).json({ success: true })
    } catch (error: any) {
      console.error('DELETE /api/activities error:', error)
      return res.status(500).json({ error: 'server error' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

export default withHousehold(handler)
