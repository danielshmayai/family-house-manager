'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { useLang } from '@/lib/language-context'
import { t, type Lang } from '@/lib/i18n'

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

function timeAgo(lang: Lang, iso: string) {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (mins < 1) return t(lang, 'notificationsJustNow')
  if (mins < 60) return t(lang, 'notificationsMinutesAgo')(mins)
  const hours = Math.floor(mins / 60)
  if (hours < 24) return t(lang, 'notificationsHoursAgo')(hours)
  return t(lang, 'notificationsDaysAgo')(Math.floor(hours / 24))
}

function iconFor(type: string) {
  switch (type) {
    case 'POINTS_ADDED': return '⭐'
    case 'POINTS_REMOVED': return '↩️'
    case 'TASK_ASSIGNED': return '📋'
    case 'TASK_COMPLETED': return '✅'
    case 'TASK_UNCOMPLETED': return '🔄'
    case 'SENT_CONFIRMATION': return '📤'
    default: return '🔔'
  }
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
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    window.addEventListener('notifications:refresh', onFocus)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('notifications:refresh', onFocus)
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
          padding: '10px 14px',
          background: 'rgba(255,255,255,0.2)',
          border: '2px solid rgba(255,255,255,0.4)',
          borderRadius: '12px',
          color: 'white',
          fontSize: 'clamp(12px, 3vw, 14px)',
          fontWeight: '700',
          cursor: 'pointer',
          WebkitTapHighlightColor: 'transparent',
        }}
      >
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: '-6px', insetInlineEnd: '-6px',
            minWidth: '20px', height: '20px', padding: '0 5px', boxSizing: 'border-box',
            background: '#ef4444', color: 'white', borderRadius: '10px',
            fontSize: '11px', fontWeight: '800', lineHeight: '20px', textAlign: 'center',
            border: '2px solid white',
          }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          onClick={closePanel}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 1000,
            display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
            padding: 'clamp(12px, 4vw, 40px) 16px',
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            dir={lang === 'he' ? 'rtl' : 'ltr'}
            style={{
              background: 'white', color: '#1f2937', borderRadius: '18px',
              width: '100%', maxWidth: '480px', maxHeight: '80vh',
              display: 'flex', flexDirection: 'column',
              boxShadow: '0 20px 50px rgba(0,0,0,0.3)', overflow: 'hidden',
            }}
          >
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '16px 18px', borderBottom: '1px solid #e5e7eb',
            }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>{t(lang, 'notificationsTitle')}</h2>
              <button
                onClick={closePanel}
                style={{
                  background: '#f3f4f6', border: 'none', borderRadius: '10px',
                  padding: '8px 12px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', color: '#374151',
                }}
              >
                {t(lang, 'notificationsClose')}
              </button>
            </div>

            <div style={{ overflowY: 'auto', padding: '8px 0' }}>
              {items.length === 0 && (
                <div style={{ padding: '32px 16px', textAlign: 'center', color: '#6b7280', fontSize: '14px' }}>
                  {t(lang, 'notificationsEmpty')}
                </div>
              )}
              {items.map(n => {
                const title = lang === 'he' ? (n.titleHe || n.title) : n.title
                const message = lang === 'he' ? (n.messageHe || n.message) : n.message
                const isSent = n.type === 'SENT_CONFIRMATION'
                return (
                  <div key={n.id} style={{
                    display: 'flex', gap: '12px', padding: '12px 18px',
                    background: n.isRead ? 'transparent' : '#eef2ff',
                    borderInlineStart: n.isRead ? '4px solid transparent' : '4px solid #667eea',
                  }}>
                    <div style={{ fontSize: '22px', lineHeight: 1.2 }}>{iconFor(n.type)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'baseline' }}>
                        <div style={{ fontWeight: 800, fontSize: '14px' }}>{title}</div>
                        <div style={{ fontSize: '11px', color: '#9ca3af', whiteSpace: 'nowrap' }}>{timeAgo(lang, n.createdAt)}</div>
                      </div>
                      {isSent && (
                        <div style={{ fontSize: '11px', color: '#667eea', fontWeight: 700, marginTop: '2px' }}>
                          {t(lang, 'notificationsSentLabel')}
                        </div>
                      )}
                      <div style={{
                        fontSize: '13px', color: '#4b5563', marginTop: '4px', wordBreak: 'break-word',
                        ...(isSent ? { background: '#f9fafb', borderRadius: '8px', padding: '6px 8px', fontStyle: 'italic' } : {}),
                      }}>
                        {message}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
