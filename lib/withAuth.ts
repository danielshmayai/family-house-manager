import { NextApiRequest, NextApiResponse } from 'next'
import { getSessionUser, isManager, SessionUser } from './apiAuth'
import { PRODUCT_ADMIN_EMAIL } from './productAdmin'
import { withLogging } from './withLogging'

export type HouseholdUser = SessionUser & { householdId: string }

type AuthedHandler<U> = (req: NextApiRequest, res: NextApiResponse, user: U) => Promise<any> | any

/**
 * Fail-closed wrapper for household-scoped endpoints: 401 without a session,
 * 400 without a household, and 403 when the request names another household.
 * Handlers must scope queries by `user.householdId`, never by request input.
 */
export function withHousehold(handler: AuthedHandler<HouseholdUser>) {
  return withLogging(async (req, res) => {
    const user = await getSessionUser(req, res)
    if (!user) return res.status(401).json({ error: 'Unauthorized' })
    if (!user.householdId) return res.status(400).json({ error: 'No household' })

    for (const requested of [req.query?.householdId, req.body?.householdId]) {
      if (requested && requested !== user.householdId) {
        return res.status(403).json({ error: 'You do not have access to this household' })
      }
    }
    return handler(req, res, user as HouseholdUser)
  })
}

/** Fail-closed wrapper for product-admin endpoints. */
export function withProductAdmin(handler: AuthedHandler<SessionUser>) {
  return withLogging(async (req, res) => {
    const user = await getSessionUser(req, res)
    if (!user) return res.status(401).json({ error: 'Unauthorized' })
    if (user.email !== PRODUCT_ADMIN_EMAIL) return res.status(403).json({ error: 'Forbidden' })
    return handler(req, res, user)
  })
}

/** Sends 403 and returns false unless the user is an ADMIN or MANAGER. */
export function requireManager(user: SessionUser, res: NextApiResponse): boolean {
  if (isManager(user.role)) return true
  res.status(403).json({ error: 'Managers only' })
  return false
}
