import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { clientIp, hitRateLimit } from '@/lib/rateLimit'

const HOUR_MS = 60 * 60_000

export async function POST(req: NextRequest) {
  try {
    const { email: rawEmail, code, newPassword } = await req.json()

    // Strings only: an object here would reach Prisma as a filter and match any code
    if (![rawEmail, code, newPassword].every(v => typeof v === 'string' && v)) {
      return NextResponse.json({ error: 'Email, code and new password are required' }, { status: 400 })
    }

    if (newPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 })
    }

    // Per-email cap makes guessing a 6-digit code infeasible, whatever IPs are used
    const email = rawEmail.toLowerCase().trim()
    if (
      hitRateLimit(`reset-ip:${clientIp(req.headers)}`, { max: 30, windowMs: HOUR_MS }) ||
      hitRateLimit(`reset:${email}`, { max: 10, windowMs: HOUR_MS })
    ) {
      return NextResponse.json({ error: 'Too many requests, please try again later' }, { status: 429 })
    }

    const otp = await prisma.otpCode.findFirst({
      where: {
        email,
        code,
        type: 'password-reset',
        used: false,
        expiresAt: { gt: new Date() },
      },
    })

    if (!otp) {
      return NextResponse.json({ error: 'Invalid or expired code' }, { status: 400 })
    }

    const passwordHash = await bcrypt.hash(newPassword, 12)
    await prisma.$transaction([
      prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } }),
      prisma.user.update({ where: { email }, data: { passwordHash, setupToken: null } }),
    ])

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[reset-password]', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
