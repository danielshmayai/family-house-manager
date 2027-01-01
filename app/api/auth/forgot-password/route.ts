import { NextRequest, NextResponse } from 'next/server'
import { randomInt } from 'crypto'
import prisma from '@/lib/prisma'
import { sendPasswordResetEmail, emailConfigured } from '@/lib/email'
import { clientIp, hitRateLimit } from '@/lib/rateLimit'

const HOUR_MS = 60 * 60_000
const CODE_TTL_MS = 15 * 60_000

export async function POST(req: NextRequest) {
  try {
    const { email: rawEmail } = await req.json()
    if (!rawEmail || typeof rawEmail !== 'string') {
      return NextResponse.json({ error: 'Email required' }, { status: 400 })
    }
    const email = rawEmail.toLowerCase().trim()

    if (
      hitRateLimit(`forgot-ip:${clientIp(req.headers)}`, { max: 20, windowMs: HOUR_MS }) ||
      hitRateLimit(`forgot:${email}`, { max: 5, windowMs: HOUR_MS })
    ) {
      return NextResponse.json({ error: 'Too many requests, please try again later' }, { status: 429 })
    }

    const user = await prisma.user.findUnique({ where: { email } })
    if (user) {
      const code = randomInt(100_000, 1_000_000).toString()

      // Only the newest code may be used
      await prisma.$transaction([
        prisma.otpCode.updateMany({
          where: { email: user.email, type: 'password-reset', used: false },
          data: { used: true },
        }),
        prisma.otpCode.create({
          data: { email: user.email, code, type: 'password-reset', expiresAt: new Date(Date.now() + CODE_TTL_MS) },
        }),
      ])

      try {
        await sendPasswordResetEmail(user.email, code)
      } catch (emailErr) {
        console.error('[forgot-password] Email send failed:', emailErr)
      }
    }

    // Same answer whether or not the account exists, so emails can't be enumerated
    return NextResponse.json({ success: true, emailSent: emailConfigured })
  } catch (err) {
    console.error('[forgot-password]', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
