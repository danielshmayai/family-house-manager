'use client'
import React, { useCallback, useEffect, useState } from 'react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import IconDisplay from '@/components/IconDisplay'
import { refreshNotifications } from '@/components/NotificationBell'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useLang } from '@/lib/language-context'

type Pending = {
  id: string
  eventType: string
  pendingPoints: number
  metadata: string | null
  activity: { name: string; icon: string | null } | null
  recordedBy: { name: string | null }
}

function readMeta(metadata: string | null): { note?: string; photo?: string } {
  try { return JSON.parse(metadata ?? '{}') ?? {} } catch { return {} }
}

/** Chores that wait for a parent. Shows nothing when there are none. */
export function ApprovalsCard({ onHandled }: { onHandled: () => void }) {
  const { lang } = useLang()
  const { alertDialog } = useConfirm()
  const he = lang === 'he'
  const [items, setItems] = useState<Pending[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await fetch('/api/approvals').catch(() => null)
    if (res?.ok) setItems(await res.json())
  }, [])

   
  useEffect(() => { void load() }, [load])

  async function answer(eventId: string, approve: boolean) {
    setBusyId(eventId)
    const res = await fetch('/api/approvals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId, approve }),
    }).catch(() => null)
    // 409: another parent got there first, so reloading is all that is needed
    if (!res?.ok && res?.status !== 409) {
      await alertDialog({ title: he ? 'הפעולה לא נשמרה. נסו שוב.' : 'Not saved. Try again.' })
    }
    await load()
    setBusyId(null)
    refreshNotifications()
    onHandled()
  }

  if (items.length === 0) return null

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto 12px', padding: '0 clamp(12px, 3vw, 20px)' }}>
      <Card padding="sm">
        <h2 style={{ margin: '0 0 10px', fontSize: 'clamp(14px,4vw,16px)', fontWeight: 800 }}>
          ⏳ {he ? 'ממתין לאישור שלך' : 'Waiting for your approval'} ({items.length})
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map(item => {
            const { note, photo } = readMeta(item.metadata)
            return (
              <div key={item.id} style={{ background: 'var(--color-surface)', borderRadius: 'var(--radius-sm)', padding: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <IconDisplay icon={item.activity?.icon ?? undefined} fallback="⭐" size={24} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700 }}>{item.activity?.name ?? item.eventType}</div>
                    <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>
                      {item.recordedBy.name} · {item.pendingPoints} {he ? 'נקודות' : 'points'}
                    </div>
                    {note && <div style={{ fontSize: 13, marginTop: 4 }}>📝 {note}</div>}
                  </div>
                </div>
                {photo && (
                  // eslint-disable-next-line @next/next/no-img-element -- private image behind the session; the optimizer cannot fetch it
                  <img src={photo} alt={he ? 'תמונה של הביצוע' : 'Photo of the chore'} style={{ width: '100%', maxHeight: 240, objectFit: 'contain', borderRadius: 10, marginTop: 10 }} />
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                  <Button fullWidth disabled={busyId === item.id} onClick={() => answer(item.id, true)}>✓ {he ? 'אשר' : 'Approve'}</Button>
                  <Button fullWidth variant="secondary" disabled={busyId === item.id} onClick={() => answer(item.id, false)}>{he ? 'החזר לביצוע' : 'Send back'}</Button>
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
