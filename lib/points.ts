import type { Prisma } from '@prisma/client'

type Db = Pick<Prisma.TransactionClient, 'event' | 'walletTransaction' | 'prizeRedemption'>

/**
 * Points each of these members can still spend: earned, minus converted in the wallet,
 * minus spent on prizes (a cancelled prize gives its points back). Can be negative after an undo.
 */
export async function spendablePoints(db: Db, householdId: string, userIds: string[]): Promise<Map<string, number>> {
  const [earned, converted, prizes] = await Promise.all([
    db.event.groupBy({
      by: ['recordedById'],
      where: { householdId, recordedById: { in: userIds } },
      _sum: { points: true },
    }),
    db.walletTransaction.groupBy({
      by: ['createdById'],
      where: { type: 'POINTS_CONVERSION', createdById: { in: userIds } },
      _sum: { pointsUsed: true },
    }),
    db.prizeRedemption.groupBy({
      by: ['userId'],
      where: { householdId, userId: { in: userIds }, status: { not: 'CANCELLED' } },
      _sum: { pointsCost: true },
    }),
  ])

  const totals = new Map(userIds.map(id => [id, 0]))
  const add = (id: string, points: number) => totals.set(id, (totals.get(id) ?? 0) + points)
  for (const row of earned) add(row.recordedById, row._sum.points ?? 0)
  for (const row of converted) add(row.createdById, -(row._sum.pointsUsed ?? 0))
  for (const row of prizes) add(row.userId, -(row._sum.pointsCost ?? 0))
  return totals
}

export async function spendablePointsOf(db: Db, householdId: string, userId: string): Promise<number> {
  return (await spendablePoints(db, householdId, [userId])).get(userId) ?? 0
}
