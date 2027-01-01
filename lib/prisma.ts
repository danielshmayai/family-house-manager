import { PrismaClient } from '@prisma/client'

/**
 * SQLite allows one writer at a time. With several connections, parallel transactions that
 * read and then write fail with "database is locked" after a 5 second stall; with a single
 * one they queue. Inside `$transaction(async tx => ...)` every query must therefore go
 * through `tx`: using `prisma` there would wait for the connection the transaction holds.
 */
function databaseUrl(): string {
  const url = process.env.DATABASE_URL || 'file:./dev.db'
  if (!url.startsWith('file:') || url.includes('connection_limit=')) return url
  return `${url}${url.includes('?') ? '&' : '?'}connection_limit=1`
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }
const prisma = globalForPrisma.prisma ?? new PrismaClient({ datasourceUrl: databaseUrl() })
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma

export default prisma
