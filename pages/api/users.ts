import { NextApiRequest, NextApiResponse } from 'next'
import prisma from '../../lib/prisma'
import bcrypt from 'bcryptjs'
import { HouseholdUser, requireManager, withHousehold } from '../../lib/withAuth'
import { isManager } from '../../lib/apiAuth'
import { rateLimit } from '../../lib/rateLimit'

const ROLES = ['ADMIN', 'MANAGER', 'MEMBER']

const SAFE_USER_FIELDS = {
  id: true, email: true, name: true, householdId: true,
  role: true, language: true, theme: true, otpEnabled: true, createdAt: true,
} as const

/** Loads a member of the caller's household; responds 404 for anyone else. */
async function findMember(id: unknown, user: HouseholdUser, res: NextApiResponse) {
  const member = await prisma.user.findFirst({
    where: { id: String(id), householdId: user.householdId },
    select: { id: true, role: true },
  })
  if (!member) res.status(404).json({ error: 'User not found' })
  return member
}

async function handler(req: NextApiRequest, res: NextApiResponse, user: HouseholdUser) {
  if (req.method === 'GET') {
    const users = await prisma.user.findMany({
      where: { householdId: user.householdId },
      select: { ...SAFE_USER_FIELDS, passwordHash: true },
    })
    // The client only needs to know that setup is unfinished, never the hash or token
    return res.json(users.map(({ passwordHash, ...u }: { passwordHash: string | null }) => ({ ...u, setupPending: !passwordHash })))
  }

  if (rateLimit(req, res, { max: 30, windowMs: 60_000, keyPrefix: 'users-write' })) return

  if (req.method === 'PUT') {
    const { id, name, role } = req.body
    if (!id) return res.status(400).json({ error: 'id required' })
    if (role !== undefined && !ROLES.includes(role)) return res.status(400).json({ error: 'Invalid role' })
    if (name !== undefined && typeof name !== 'string') return res.status(400).json({ error: 'Invalid name' })

    const member = await findMember(id, user, res)
    if (!member) return

    if (!isManager(user.role)) {
      const changesRole = role !== undefined && role !== member.role
      if (member.id !== user.id || changesRole) {
        return res.status(403).json({ error: 'You can only update your own name' })
      }
    }
    // A MANAGER may neither edit an ADMIN nor create one
    if (user.role !== 'ADMIN' && (member.role === 'ADMIN' || role === 'ADMIN')) {
      return res.status(403).json({ error: 'Only an admin can manage admins' })
    }

    const updated = await prisma.user.update({
      where: { id: member.id },
      data: { ...(name !== undefined && { name }), ...(role !== undefined && { role }) },
      select: SAFE_USER_FIELDS,
    })
    return res.json(updated)
  }

  if (req.method === 'PATCH') {
    // Manager resets a member's password
    if (!requireManager(user, res)) return
    const { id, newPassword } = req.body
    if (!id || !newPassword) return res.status(400).json({ error: 'id and newPassword required' })
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' })
    }

    const member = await findMember(id, user, res)
    if (!member) return
    if (member.role === 'ADMIN' && user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only an admin can manage admins' })
    }

    const passwordHash = await bcrypt.hash(newPassword, 10)
    await prisma.user.update({ where: { id: member.id }, data: { passwordHash, setupToken: null } })
    return res.json({ success: true })
  }

  if (req.method === 'DELETE') {
    if (!requireManager(user, res)) return
    const id = req.body?.id || req.query?.id
    if (!id) return res.status(400).json({ error: 'id required' })

    const member = await findMember(id, user, res)
    if (!member) return
    if (member.role === 'ADMIN' && user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only an admin can manage admins' })
    }

    // Events do not cascade, so they go first, atomically with the user
    await prisma.$transaction([
      prisma.event.deleteMany({ where: { recordedById: member.id } }),
      prisma.user.delete({ where: { id: member.id } }),
    ])
    return res.json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

export default withHousehold(handler)
