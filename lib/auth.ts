import { AuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import prisma from './prisma'
import bcrypt from 'bcryptjs'
import { clientIp, hitRateLimit } from './rateLimit'

/** Error codes that signIn() hands back to the login page. */
export const PENDING_APPROVAL = 'PENDING_APPROVAL'
export const TOO_MANY_ATTEMPTS = 'TOO_MANY_ATTEMPTS'

const LOGIN_WINDOW_MS = 15 * 60_000

function toTokenUser(user: {
  id: string; name: string | null; email: string; role: string; householdId: string | null; language: string
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    householdId: user.householdId,
    language: user.language,
  }
}

/** The only NextAuth configuration. Both routers must import this one. */
export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (typeof credentials?.email !== 'string' || typeof credentials?.password !== 'string') return null

        const ip = clientIp(req?.headers)
        const account = `${ip}:${credentials.email.trim().toLowerCase()}`
        if (
          hitRateLimit(`login-ip:${ip}`, { max: 50, windowMs: LOGIN_WINDOW_MS }) ||
          hitRateLimit(`login:${account}`, { max: 10, windowMs: LOGIN_WINDOW_MS })
        ) {
          throw new Error(TOO_MANY_ATTEMPTS)
        }

        const user = await prisma.user.findUnique({ where: { email: credentials.email } })
        if (!user || !user.passwordHash) return null
        const valid = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!valid) return null
        // Only revealed to someone who already proved they know the password
        if (user.approvalStatus === 'PENDING') throw new Error(PENDING_APPROVAL)
        return toTokenUser(user)
      },
    }),
  ],
  session: { strategy: 'jwt' },
  pages: { signIn: '/auth/login' },
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) token.user = toTokenUser(user as any)
      // When the client calls update(), re-fetch the user so the UI sees fresh data
      const id = (token as any).user?.id
      if (trigger === 'update' && id) {
        const fresh = await prisma.user.findUnique({ where: { id } })
        if (fresh) token.user = toTokenUser(fresh)
      }
      return token
    },
    async session({ session, token }) {
      if (token && (token as any).user) session.user = (token as any).user
      return session
    },
  },
}
