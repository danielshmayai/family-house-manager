import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { HouseholdUser, requireManager, withHousehold } from '../../lib/withAuth'

/** True when the category belongs to the caller's household; otherwise responds 404. */
async function ownsCategory(id: string, user: HouseholdUser, res: NextApiResponse): Promise<boolean> {
  const category = await prisma.category.findUnique({ where: { id }, select: { householdId: true } })
  if (category?.householdId === user.householdId) return true
  res.status(404).json({ error: 'Category not found' })
  return false
}

async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser){
  try{
    if (req.method !== 'GET' && !requireManager(user, res)) return

    if (req.method === 'GET'){
      const { id, includeInactive } = req.query
      
      if (id) {
        const category = await prisma.category.findUnique({
          where: { id: String(id) },
          include: { 
            activities: {
              where: includeInactive ? {} : { isActive: true },
              orderBy: [{ position: 'asc' }, { createdAt: 'asc' }]
            }
          }
        })
        // Categories without a household are shared defaults
        if (!category || (category.householdId && category.householdId !== user.householdId)) {
          return res.status(404).json({ error: 'Category not found' })
        }
        return res.json(category)
      }

      const where: any = { householdId: user.householdId }
      if (!includeInactive) where.isActive = true

      const cats = await prisma.category.findMany({ 
        where,
        include: { 
          activities: {
            where: includeInactive ? {} : { isActive: true },
            orderBy: [{ position: 'asc' }, { createdAt: 'asc' }]
          }
        },
        orderBy: [
          { position: 'asc' },
          { createdAt: 'asc' }
        ]
      })
      return res.json(cats)
    }

    if (req.method === 'POST'){
      const { key, name, description, icon, color, position, isActive } = req.body
      if (!name) return res.status(400).json({ error: 'name is required' })
      
      const c = await prisma.category.create({ 
        data: {
          key: key || `category_${Date.now()}`,
          name,
          description,
          icon,
          color,
          position: position || 0,
          isActive: isActive !== undefined ? isActive : true,
          householdId: user.householdId
        }
      })
      return res.json(c)
    }

    if (req.method === 'PUT' || req.method === 'PATCH'){
      const payload = req.body || {}
      const id = payload.id || req.query.id
      if (!id) return res.status(400).json({ error: 'missing id' })
      
      if (!(await ownsCategory(String(id), user, res))) return

      const updateData: any = {}
      if (payload.name !== undefined) updateData.name = payload.name
      if (payload.description !== undefined) updateData.description = payload.description
      if (payload.icon !== undefined) updateData.icon = payload.icon
      if (payload.color !== undefined) updateData.color = payload.color
      if (payload.position !== undefined) updateData.position = payload.position
      if (payload.isActive !== undefined) updateData.isActive = payload.isActive
      
      const updated = await prisma.category.update({ 
        where: { id: String(id) }, 
        data: updateData,
        include: { activities: true }
      })
      return res.json(updated)
    }

    if (req.method === 'DELETE'){
      const id = req.query.id
      if (!id) return res.status(400).json({ error: 'missing id' })

      const categoryId = String(id)
      if (!(await ownsCategory(categoryId, user, res))) return

      // Find all activities in this category
      const activities = await prisma.activity.findMany({
        where: { categoryId },
        select: { id: true }
      })
      const activityIds = activities.map((a: { id: string }) => a.id)

      // Delete all events referencing these activities (cascade effect on scoring)
      let eventsDeleted = 0
      if (activityIds.length > 0) {
        const result = await prisma.event.deleteMany({
          where: { activityId: { in: activityIds } }
        })
        eventsDeleted = result.count
      }

      // Delete all activities in this category
      const activitiesResult = await prisma.activity.deleteMany({
        where: { categoryId }
      })

      // Delete the category
      await prisma.category.delete({ where: { id: categoryId } })

      return res.json({
        ok: true,
        cascaded: {
          activitiesDeleted: activitiesResult.count,
          eventsDeleted
        }
      })
    }

    res.status(405).end()
  }catch(e: any){
    console.error('[categories] error:', e?.stack || e)
    res.status(500).json({ error: 'server error' })
  }
}

export default withHousehold(handler)
