import { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth'
import { authOptions } from './auth'
import prisma from './prisma'

export type SessionUser = {
  id: string
  name: string | null
  email: string
  role: string
  householdId: string | null
}

/**
 * Get the authenticated user, or null.
 * The JWT only proves identity: role, household and approval are read from the
 * database, so a demoted, removed or unapproved user loses access immediately.
 */
export async function getSessionUser(req: NextApiRequest, res: NextApiResponse): Promise<SessionUser | null> {
  const session = await getServerSession(req, res, authOptions)
  const id = (session?.user as any)?.id
  if (typeof id !== 'string') return null

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, householdId: true, approvalStatus: true },
  })
  if (!user || user.approvalStatus === 'PENDING') return null
  return { id: user.id, name: user.name, email: user.email, role: user.role, householdId: user.householdId }
}

/**
 * Verify that a user belongs to the given household.
 */
export async function verifyHouseholdAccess(userId: string, householdId: string): Promise<boolean> {
  const user = await prisma.user.findFirst({
    where: { id: userId, householdId },
    select: { id: true }
  })
  return !!user
}

/**
 * Check if user has manager-level permissions (ADMIN or MANAGER role).
 */
export function isManager(role: string): boolean {
  return role === 'ADMIN' || role === 'MANAGER'
}
