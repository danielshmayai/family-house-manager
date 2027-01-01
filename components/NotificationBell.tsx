'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { useLang } from '@/lib/language-context'
import { t, type Lang } from '@/lib/i18n'
import Sheet from '@/components/ui/Sheet'

type AppNotification = {
  id: string
  type: string
  title: string
  titleHe: string | null
  message: string
  messageHe: string | null
  isRead: boolean
  createdAt: string
}

const POLL_MS = 30_000
export const NOTIFICATIONS_REFRESH_EVENT = 'notifications:refresh'

function timeAgo(lang: Lang, iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return t(lang, 'notificationsJustNow')
  if (mins < 60) return t(lang, 'notificationsMinutesAgo')(mins)
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t(lang, 'notificationsHoursAgo')(hours)
  return t(lang, 'notificationsDaysAgo')(Math.floor(hours / 24))
}

const ICONS: Record<string, string> = {
  POINTS_ADDED: '⭐',
  POINTS_REMOVED: '↩️',
  TASK_ASSIGNED: '📋',
  TASK_COMPLETED: '✅',
  TASK_UNCOMPLETED: '🔄',
  WALLET_CREDIT: '💰',
  WALLET_DEBIT: '💸',
  WALLET_RECURRING: '🔁',
  WALLET_TX_CANCELLED: '↩️',
  WALLET_REQUEST_CREATED: '🙋',
  WALLET_REQUEST_APPROVED: '✅',
  WALLET_REQUEST_DENIED: '❌',
  APPROVAL_REQUESTED: '⏳',
  POINTS_APPROVED: '⭐',
  POINTS_REJECTED: '↩️',
  PRIZE_REDEEMED: '🎁',
  PRIZE_FULFILLED: '🎉',
  PRIZE_CANCELLED: '↩️',
  ROTATION_TURN: '🔄',
  SENT_CONFIRMATION: '📤',
}

export function refreshNotifications() {
  window.dispatchEvent(new Event(NOTIFICATIONS_REFRESH_EVENT))
}

export default function NotificationBell() {
  const { lang } = useLang()
  const [items, setItems] = useState<AppNotification[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/user-notifications')
      if (!res.ok) return
      const data = await res.json()
      setItems(data.notifications || [])
      setUnread(data.unreadCount || 0)
    } catch {}
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, POLL_MS)
    window.addEventListener('focus', load)
    window.addEventListener(NOTIFICATIONS_REFRESH_EVENT, load)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', load)
      window.removeEventListener(NOTIFICATIONS_REFRESH_EVENT, load)
    }
  }, [load])

  const openPanel = async () => {
    setOpen(true)
    await load()
    setUnread(0)
    fetch('/api/user-notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => {})
  }

  const closePanel = () => {
    setOpen(false)
    setItems(prev => prev.map(n => ({ ...n, isRead: true })))
  }

  return (
    <>
      <button
        onClick={openPanel}
        aria-label={t(lang, 'notificationsTitle')}
        style={{
          position: 'relative',
          width: 44, height: 44,
          background: 'rgba(255,255,255,0.2)',
          border: '1.5px solid rgba(255,255,255,0.4)',
          borderRadius: 'var(--radius-sm, 12px)',
          color: '#fff', fontSize: 20, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: -6, insetInlineEnd: -6,
            minWidth: 20, height: 20, padding: '0 5px', boxSizing: 'border-box',
            background: 'var(--color-danger)', color: '#fff', borderRadius: 10,
            fontSize: 11, fontWeight: 800, lineHeight: '17px', textAlign: 'center',
            border: '1.5px solid #fff',
          }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      <Sheet open={open} onClose={closePanel} title={t(lang, 'notificationsTitle')}>
        {items.length === 0 ? (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-muted)', fontSize: 14 }}>
            {t(lang, 'notificationsEmpty')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {items.map(n => {
              const title = lang === 'he' ? (n.titleHe || n.title) : n.title
              const message = lang === 'he' ? (n.messageHe || n.message) : n.message
              const isSent = n.type === 'SENT_CONFIRMATION'
              return (
                <div key={n.id} style={{
                  display: 'flex', gap: 12, padding: '12px 14px',
                  borderRadius: 'var(--radius-sm, 12px)',
                  background: n.isRead ? 'var(--color-surface)' : '#EEF2FF',
                  borderInlineStart: `4px solid ${n.isRead ? 'transparent' : 'var(--color-brand)'}`,
                }}>
                  <div style={{ fontSize: 22, lineHeight: 1.2 }} aria-hidden="true">{ICONS[n.type] || '🔔'}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
                      <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--color-ink)' }}>{title}</div>
                      <div style={{ fontSize: 11, color: 'var(--color-muted)', whiteSpace: 'nowrap' }}>{timeAgo(lang, n.createdAt)}</div>
                    </div>
                    {isSent && (
                      <div style={{ fontSize: 11, color: 'var(--color-brand)', fontWeight: 700, marginTop: 2 }}>
                        {t(lang, 'notificationsSentLabel')}
                      </div>
                    )}
                    <div style={{
                      fontSize: 13, color: 'var(--color-ink)', opacity: 0.85, marginTop: 4, wordBreak: 'break-word', lineHeight: 1.5,
                      ...(isSent ? { background: 'var(--color-card)', borderRadius: 8, padding: '6px 8px', fontStyle: 'italic' } : {}),
                    }}>
                      {message}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Sheet>
    </>
  )
}
