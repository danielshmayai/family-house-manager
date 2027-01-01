import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import { randomUUID } from 'crypto'
import { HouseholdUser, requireManager, withHousehold } from '../../lib/withAuth'
import { rateLimit } from '../../lib/rateLimit'
import { sendApprovalRequestEmail } from '../../lib/email'
import { PRODUCT_ADMIN_EMAIL } from '../../lib/productAdmin'

async function handler(req: NextApiRequest, res: NextApiResponse, sessionUser: HouseholdUser){
  try{
    if (req.method === 'DELETE') {
      if (sessionUser.role !== 'ADMIN') return res.status(403).json({ error: 'Only admin can delete the household' })
      const householdId = sessionUser.householdId

      // Delete in correct FK order
      await prisma.event.deleteMany({ where: { householdId } })
      const categories = await prisma.category.findMany({ where: { householdId }, select: { id: true } })
      const catIds = categories.map((c: { id: string }) => c.id)
      if (catIds.length > 0) {
        await prisma.activity.deleteMany({ where: { categoryId: { in: catIds } } })
      }
      await prisma.category.deleteMany({ where: { householdId } })
      await prisma.invite.deleteMany({ where: { householdId } })
      await prisma.user.updateMany({ where: { householdId }, data: { householdId: null, role: 'MEMBER', approvalStatus: 'PENDING' } })
      await prisma.household.delete({ where: { id: householdId } })

      // Give the admin a new approvalToken so they can re-request a family via the register flow
      const approvalToken = randomUUID()
      const adminUser = await prisma.user.update({
        where: { id: sessionUser.id },
        data: { approvalToken, role: 'ADMIN' },
      })

      // Notify product admin so the user can be re-approved if desired
      const proto = (req.headers['x-forwarded-proto'] as string) || 'http'
      const host = req.headers.host || 'localhost:3000'
      const defaultFamily = `${adminUser.name || adminUser.email}'s Family`
      const approveUrl = `${proto}://${host}/api/admin/approve?token=${approvalToken}&family=${encodeURIComponent(defaultFamily)}&lang=${adminUser.language}`
      try {
        await sendApprovalRequestEmail(PRODUCT_ADMIN_EMAIL, adminUser.name || adminUser.email, adminUser.email, defaultFamily, approveUrl)
      } catch (emailErr) {
        console.error('Failed to send re-approval email (non-fatal):', emailErr)
      }

      return res.json({ success: true })
    }

    if (req.method === 'POST'){
      if (rateLimit(req, res, { max: 10, windowMs: 60_000, keyPrefix: 'household-invite' })) return
      if (!requireManager(sessionUser, res)) return
      if (req.body?.action !== 'generateInvite') return res.status(400).json({ error: 'Unknown action' })

      const invite = await prisma.invite.create({
        data: {
          householdId: sessionUser.householdId,
          code: randomUUID().substring(0, 8).toUpperCase(),
          createdById: sessionUser.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
        }
      })
      return res.json({ code: invite.code, expiresAt: invite.expiresAt })
    }

    res.status(405).end()
  }catch(e: any){
    console.error('[households] error:', e?.stack || e)
    res.status(500).json({ error: 'server error' })
  }
}

export default withHousehold(handler)
