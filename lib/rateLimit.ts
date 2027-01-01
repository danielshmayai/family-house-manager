import { NextApiRequest, NextApiResponse } from 'next'

type RateLimitEntry = {
  count: number
  resetTime: number
}

const store = new Map<string, RateLimitEntry>()

// Clean up expired entries periodically
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of store) {
    if (now > entry.resetTime) store.delete(key)
  }
}, 60_000)

type RateLimitOptions = {
  windowMs?: number  // Time window in ms (default: 60000 = 1 minute)
  max?: number       // Max requests per window (default: 30)
  keyPrefix?: string // Prefix for the key (to separate different endpoints)
}

type HeaderSource = Headers | Record<string, string | string[] | undefined> | undefined

/**
 * Client IP for rate limiting. Fly overwrites Fly-Client-IP on every request, while
 * the first X-Forwarded-For entry is whatever the caller sent, so Fly's header wins.
 */
export function clientIp(headers: HeaderSource): string {
  const get = (name: string) => {
    const value = headers instanceof Headers ? headers.get(name) : headers?.[name]
    return Array.isArray(value) ? value[0] : value
  }
  return get('fly-client-ip')?.trim() || get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
}

/** Count a hit for `key`. Returns true once the key is over its limit for the window. */
export function hitRateLimit(key: string, { windowMs, max }: { windowMs: number; max: number }): boolean {
  const now = Date.now()
  const entry = store.get(key)
  if (!entry || now > entry.resetTime) {
    store.set(key, { count: 1, resetTime: now + windowMs })
    return max < 1
  }
  entry.count++
  return entry.count > max
}

/**
 * Simple in-memory rate limiter.
 * Returns true if the request should be blocked.
 */
export function rateLimit(
  req: NextApiRequest,
  res: NextApiResponse,
  options: RateLimitOptions = {}
): boolean {
  const { windowMs = 60_000, max = 30, keyPrefix = '' } = options

  const ip = clientIp(req.headers)
  const key = `${keyPrefix}:${ip === 'unknown' ? req.socket?.remoteAddress || ip : ip}`

  if (hitRateLimit(key, { windowMs, max })) {
    res.status(429).json({ error: 'Too many requests, please try again later' })
    return true
  }
  return false
}
