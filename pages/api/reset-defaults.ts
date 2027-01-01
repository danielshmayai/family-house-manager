import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { HouseholdUser, requireManager, withHousehold } from '../../lib/withAuth'
import { rateLimit } from '../../lib/rateLimit'
import { seedHouseholdDefaults } from '../../lib/defaultActivities'

async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (!requireManager(user, res)) return
  if (rateLimit(req, res, { max: 5, windowMs: 60_000, keyPrefix: 'reset-defaults' })) return

  const { householdId } = user
  const lang = req.body?.lang === 'en' ? 'en' : 'he'

  try {
    await prisma.$transaction(async tx => {
      const archivedAt = new Date()
      // Past completions are the family's points ledger, so old activities are hidden, not erased.
      // Their keys are released because the defaults are created under the same ones.
      const categories = await tx.category.findMany({
        where: { householdId },
        select: { id: true, key: true, archivedAt: true, activities: { select: { id: true, key: true, archivedAt: true } } },
      })
      const retired = (row: { id: string; archivedAt: Date | null }) =>
        ({ key: `archived_${row.id}`, isActive: false, archivedAt: row.archivedAt ?? archivedAt })
      for (const category of categories) {
        await tx.category.update({ where: { id: category.id }, data: retired(category) })
        for (const activity of category.activities) {
          await tx.activity.update({ where: { id: activity.id }, data: retired(activity) })
        }
      }
      await seedHouseholdDefaults(tx, householdId, user.id, lang)
    }, { timeout: 20_000 })

    return res.json({ success: true })
  } catch (e) {
    console.error('Reset defaults error:', e)
    return res.status(500).json({ error: 'Failed to reset defaults' })
  }
}

export default withHousehold(handler)
