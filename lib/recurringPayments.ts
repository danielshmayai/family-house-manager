import type { RecurringPayment } from '@prisma/client'
import prisma from './prisma'
import { localDate, localMidnight } from './localTime'
import { balanceNis, creditWallet } from './money'
import { notifyOnBehalf } from './notify'

/**
 * The next payment after `from`, at midnight in the family's time zone.
 * payDay: 1–7 (Mon–Sun) for WEEKLY; 1–31 for MONTHLY, where short months pay on their last day.
 */
export function calcNextPayAt(cycleType: string, payDay: number, from: Date = new Date()): Date {
  const [y, m, d] = localDate(from).split('-').map(Number)

  if (cycleType === 'WEEKLY') {
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7
    return localMidnight(y, m, d + ((payDay - weekday + 6) % 7) + 1)
  }

  const inMonth = (month: number) => {
    const lastDay = new Date(Date.UTC(y, month, 0)).getUTCDate()
    return localMidnight(y, month, Math.min(payDay, lastDay))
  }
  const thisMonth = inMonth(m)
  return thisMonth > from ? thisMonth : inMonth(m + 1)
}

/** Pays one period. Returns the payment as it stands afterwards, or null if there was nothing to pay. */
async function payOnePeriod(payment: RecurringPayment, now: Date): Promise<RecurringPayment | null> {
  const nextPayAt = calcNextPayAt(payment.cycleType, payment.payDay, payment.nextPayAt)

  const wallet = await prisma.$transaction(async tx => {
    // Moving nextPayAt first, only from the value we read, lets exactly one run pay this period
    const { count } = await tx.recurringPayment.updateMany({
      where: { id: payment.id, isActive: true, nextPayAt: payment.nextPayAt },
      data: { lastPaidAt: now, nextPayAt },
    })
    if (count === 0) return null

    const recipient = await tx.user.findFirst({
      where: { id: payment.userId, householdId: payment.householdId },
      select: { id: true },
    })
    if (!recipient) {
      await tx.recurringPayment.update({ where: { id: payment.id }, data: { isActive: false } })
      return null
    }
    return creditWallet(tx, {
      userId: payment.userId,
      amount: payment.amount,
      type: 'RECURRING',
      description: payment.description,
      createdById: payment.createdById,
    })
  })
  if (!wallet) return null

  await notifyOnBehalf({
    actor: { id: payment.createdById },
    target: { id: payment.userId },
    kind: 'WALLET_RECURRING',
    amount: payment.amount,
    balance: balanceNis(wallet),
    description: payment.description,
  })
  return { ...payment, nextPayAt }
}

/** Pays everything that is due, including each period missed while the server was down. */
export async function processDuePayments(now: Date = new Date()): Promise<number> {
  const due = await prisma.recurringPayment.findMany({ where: { isActive: true, nextPayAt: { lte: now } } })
  let paid = 0
  for (const payment of due) {
    try {
      let current: RecurringPayment | null = payment
      while (current && current.nextPayAt <= now) {
        current = await payOnePeriod(current, now)
        if (current) paid++
      }
    } catch (error) {
      // One broken payment must not hold up the other families; it is retried on the next run
      console.error(`[recurring] payment ${payment.id} failed:`, error)
    }
  }
  return paid
}
