import { signOut } from 'next-auth/react'

/** hint: an iPhone only allows push once the app is on the home screen. */
export type PushState = 'on' | 'off' | 'blocked' | 'hint' | 'unsupported'

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

export async function pushState(): Promise<PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'hint' : 'unsupported'
  }
  if (!(await navigator.serviceWorker.getRegistration())) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return (await currentSubscription()) ? 'on' : 'off'
}

const send = (method: 'POST' | 'DELETE', body: object) =>
  fetch('/api/push', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

/** Asks for permission and registers this device. Call it from a tap, or browsers refuse to ask. */
export async function enablePush(): Promise<PushState> {
  if ((await Notification.requestPermission()) !== 'granted') return pushState()
  const registration = await navigator.serviceWorker.ready
  const res = await fetch('/api/push')
  if (!res.ok) throw new Error('no push key')
  const { publicKey } = await res.json()
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
  if (!(await send('POST', subscription.toJSON())).ok) {
    await subscription.unsubscribe()
    throw new Error('device was not registered')
  }
  return 'on'
}

export async function disablePush(): Promise<PushState> {
  const subscription = await currentSubscription()
  if (subscription) {
    await send('DELETE', { endpoint: subscription.endpoint })
    await subscription.unsubscribe()
  }
  return 'off'
}

/** Signs out, and first stops this device from getting the notifications of whoever leaves. */
export async function signOutDevice(): Promise<void> {
  try { await disablePush() } catch { /* signing out matters more */ }
  await signOut({ redirect: false })
  window.location.href = '/auth/login'
}
