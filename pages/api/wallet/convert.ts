import { NextApiRequest, NextApiResponse } from 'next'
import type { Prisma } from '@prisma/client'
import prisma from '../../../lib/prisma'
import { getSessionUser } from '../../../lib/apiAuth'
import { rateLimit } from '../../../lib/rateLimit'
import { withLogging } from '../../../lib/withLogging'
import { isWalletCurrency, minPointsForOneRobux, pointsToRobux } from '../../../lib/robux'

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const sessionUser = await getSessionUser(req, res)
  if (!sessionUser) return res.status(401).json({ error: 'Unauthorized' })

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (rateLimit(req, res, { max: 10, windowMs: 60_000, keyPrefix: 'wallet-convert' })) return

  const householdId = sessionUser.householdId
  if (!householdId) {
    return res.status(400).json({ error: 'You are not in a household' })
  }

  const { points, currency = 'NIS' } = req.body
  const parsedPoints = parseInt(points, 10)

  if (!parsedPoints || isNaN(parsedPoints) || parsedPoints <= 0) {
    return res.status(400).json({ error: 'points must be a positive integer' })
  }
  if (!isWalletCurrency(currency)) {
    return res.status(400).json({ error: 'currency must be NIS or ROBUX' })
  }

  const household = await prisma.household.findUnique({
    where: { id: householdId },
    select: { pointToNisRate: true, minPointsConversion: true, robuxPerNis: true }
  })

  if (!household || household.pointToNisRate <= 0) {
    return res.status(400).json({ error: 'Point conversion rate is not configured' })
  }
  if (currency === 'ROBUX' && household.robuxPerNis <= 0) {
    return res.status(400).json({ error: 'Robux conversion is disabled' })
  }

  const minPoints = household.minPointsConversion ?? 300
  if (parsedPoints < minPoints) {
    return res.status(400).json({
      error: `Minimum conversion is ${minPoints} points`,
      minPointsConversion: minPoints,
    })
  }

  const amount = currency === 'ROBUX'
    ? pointsToRobux(parsedPoints, household.pointToNisRate, household.robuxPerNis)
    : parseFloat((parsedPoints * household.pointToNisRate).toFixed(2))

  if (currency === 'ROBUX' && amount < 1) {
    const needed = minPointsForOneRobux(household.pointToNisRate, household.robuxPerNis)
    return res.status(400).json({ error: `At least ${needed} points are needed for 1 Robux` })
  }

  const description = currency === 'ROBUX'
    ? `🎮 Converted ${parsedPoints} pts → ${amount} Robux (${household.robuxPerNis} Robux/₪)`
    : `🪙 Converted ${parsedPoints} pts → ₪${amount} (₪${household.pointToNisRate}/pt)`

  // The availability check and the writes share one transaction so that parallel
  // requests cannot spend the same points twice.
  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // Write first: this takes SQLite's write lock up front, so parallel requests queue here.
    // Starting with a read would make them deadlock when each tries to upgrade to a write.
    await tx.wallet.upsert({
      where: { userId: sessionUser.id },
      create: { userId: sessionUser.id },
      update: { updatedAt: new Date() },
    })

    const earned = await tx.event.aggregate({
      where: { recordedById: sessionUser.id, householdId },
      _sum: { points: true }
    })
    // Not filtered by currency: points spent on Robux are unavailable for money, and vice versa.
    const converted = await tx.walletTransaction.aggregate({
      where: {
        type: 'POINTS_CONVERSION',
        createdById: sessionUser.id,
        wallet: { userId: sessionUser.id }
      },
      _sum: { pointsUsed: true }
    })
    const availablePoints = (earned._sum.points ?? 0) - (converted._sum.pointsUsed ?? 0)
    if (parsedPoints > availablePoints) return { ok: false as const, availablePoints }

    const wallet = await tx.wallet.update({
      where: { userId: sessionUser.id },
      data: currency === 'ROBUX'
        ? { robuxBalance: { increment: amount } }
        : { balance: { increment: amount } },
    })

    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        amount,
        currency,
        type: 'POINTS_CONVERSION',
        description,
        pointsUsed: parsedPoints,
        createdById: sessionUser.id
      }
    })
    return { ok: true as const, wallet }
  })

  if (!result.ok) {
    return res.status(400).json({
      error: `Not enough points. Available: ${result.availablePoints}`,
      availablePoints: result.availablePoints
    })
  }

  return res.json({
    success: true,
    pointsUsed: parsedPoints,
    currency,
    nisAdded: currency === 'NIS' ? amount : 0,
    robuxAdded: currency === 'ROBUX' ? amount : 0,
    balance: result.wallet.balance,
    robuxBalance: result.wallet.robuxBalance
  })
}

export default withLogging(handler)
