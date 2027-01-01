import type { Prisma, Wallet } from '@prisma/client'

const MAX_AMOUNT = 100_000
export const AMOUNT_ERROR = `amount must be a positive number up to ${MAX_AMOUNT}`

/** Parses a user-supplied shekel amount, rounded to agorot. Null when it is not usable. */
export function parseAmount(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const amount = Math.round(Number(value) * 100) / 100
  return amount > 0 && amount <= MAX_AMOUNT ? amount : null
}

/** Adds money to a wallet and writes the matching ledger row. Call it inside a transaction. */
export async function creditWallet(
  tx: Prisma.TransactionClient,
  { userId, amount, type, description, createdById }: {
    userId: string
    amount: number
    type: 'CREDIT' | 'RECURRING'
    description: string | null
    createdById: string
  },
): Promise<Wallet> {
  const wallet = await tx.wallet.upsert({
    where: { userId },
    create: { userId, balance: amount },
    update: { balance: { increment: amount } },
  })
  await tx.walletTransaction.create({
    data: { walletId: wallet.id, amount, type, description: description || null, createdById },
  })
  return wallet
}
