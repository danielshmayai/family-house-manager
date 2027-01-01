/**
 * GET /api/users used to return every user's setupToken without authentication.
 * Revoke all outstanding tokens. Affected members can still get in through
 * "forgot password" or a password reset by their family manager.
 */

// Tokens are only ever issued when a user is created, so a user created before this
// point can never legitimately hold one again. validate() runs on every server start,
// so it must not object to tokens that were issued after the fix.
const EXPOSED_BEFORE = new Date('2027-01-01T00:00:00.000Z')

module.exports = {
  description: 'Revoke setup tokens that were readable without authentication',

  async up(prisma) {
    await prisma.user.updateMany({ where: { setupToken: { not: null } }, data: { setupToken: null } })
  },

  async validate(prisma) {
    const exposed = await prisma.user.count({
      where: { setupToken: { not: null }, createdAt: { lt: EXPOSED_BEFORE } },
    })
    if (exposed > 0) throw new Error(`${exposed} exposed setup tokens are still active`)
  },
}
