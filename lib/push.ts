import { generateVAPIDKeys, sendNotification, WebPushError } from 'web-push'
import prisma from './prisma'

type PushMessage = { title: string; titleHe: string; message: string; messageHe: string; url: string }

/**
 * The server posts to the address a browser gives it, so only the real push services are allowed.
 * Otherwise a user could make the server call any address, including internal ones.
 */
const PUSH_HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.push\.apple\.com|[\w-]+\.notify\.windows\.com)$/

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1000) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.port === '' && !url.username && PUSH_HOSTS.test(url.hostname)
  } catch {
    return false
  }
}

/** The server's push keys, created on first use so that nobody has to configure them. */
export async function pushKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const existing = await prisma.pushKey.findUnique({ where: { id: 1 } })
  // `update: {}` keeps the first pair if two requests get here together
  return existing ?? prisma.pushKey.upsert({ where: { id: 1 }, create: { id: 1, ...generateVAPIDKeys() }, update: {} })
}

/** Sends to every device of these users, each in their own language. Never throws. */
export async function sendPush(userIds: string[], text: PushMessage): Promise<void> {
  try {
    const devices = await prisma.pushSubscription.findMany({
      where: { userId: { in: userIds } },
      include: { user: { select: { language: true } } },
    })
    if (devices.length === 0) return

    const appUrl = process.env.NEXTAUTH_URL ?? ''
    const { publicKey, privateKey } = await pushKeys()
    const subject = appUrl.startsWith('https://') ? appUrl : 'mailto:push@localhost.invalid'
    const vapidDetails = { subject, publicKey, privateKey }
    await Promise.all(devices.map(async ({ id, endpoint, p256dh, auth, user }) => {
      const he = user.language === 'he'
      const payload = JSON.stringify({
        title: he ? text.titleHe : text.title,
        body: he ? text.messageHe : text.message,
        dir: he ? 'rtl' : 'ltr',
        url: text.url,
      })
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, payload, {
          vapidDetails,
          TTL: 24 * 60 * 60,
          timeout: 10_000,
        })
      } catch (err) {
        // 404 and 410 mean that the device unsubscribed or the app was removed
        if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
          await prisma.pushSubscription.deleteMany({ where: { id } })
        } else {
          console.error('[push] send failed:', err instanceof Error ? err.message : err)
        }
      }
    }))
  } catch (err) {
    console.error('[push] failed:', err)
  }
}
