import { PrismaClient } from '@prisma/client'

// Ensure DATABASE_URL exists (fallback for local dev). This avoids Prisma initialization
// failures when the environment variable wasn't set by the dev shell.
if (!process.env.DATABASE_URL) {
	// use a local sqlite file by default
	process.env.DATABASE_URL = 'file:./dev.db'
}

const globalAny: any = global
// SQLite allows one writer at a time. With several connections, Prisma's engine blocks its own
// worker threads while waiting for the write lock, so parallel interactive transactions stall
// for 5 seconds and fail. One connection makes them queue in the pool instead.
function singleConnectionUrl(url: string) {
	if (!url.startsWith('file:') || url.includes('connection_limit=')) return url
	return `${url}${url.includes('?') ? '&' : '?'}connection_limit=1`
}

const prisma = globalAny.prisma || new PrismaClient({ datasourceUrl: singleConnectionUrl(process.env.DATABASE_URL) })
if (process.env.NODE_ENV !== 'production') globalAny.prisma = prisma

export default prisma
