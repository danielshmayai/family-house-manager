'use client'
import React from 'react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { useLang } from '@/lib/language-context'

export type Redemption = {
  id: string
  prizeName: string
  pointsCost: number
  status: 'PENDING' | 'FULFILLED' | 'CANCELLED'
  createdAt: string
  user: { id: string; name: string | null }
}

/** Prizes people chose: a manager hands them over, and a member can still change their mind. */
export function RedemptionList({ items, isManager, userId, busy, onStatus }: {
  items: Redemption[]
  isManager: boolean
  userId: string
  busy: boolean
  onStatus: (id: string, status: 'FULFILLED' | 'CANCELLED') => void
}) {
  const { lang } = useLang()
  const he = lang === 'he'
  if (items.length === 0) return null

  const label = {
    PENDING: he ? '⏳ מחכה להורה' : '⏳ Waiting for a parent',
    FULFILLED: he ? '✅ התקבל' : '✅ Received',
    CANCELLED: he ? '↩️ בוטל, הנקודות חזרו' : '↩️ Cancelled, points returned',
  }

  return (
    <Card padding="sm">
      <h2 style={{ margin: 0, fontSize: 'clamp(14px,4vw,16px)', fontWeight: 800 }}>{he ? 'פרסים שנבחרו' : 'Chosen prizes'}</h2>
      {items.map(item => (
        <div key={item.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--color-line)' }}>
          <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{item.prizeName} · ⭐ {item.pointsCost}</div>
          <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>
            {item.user.name} · {new Date(item.createdAt).toLocaleDateString(he ? 'he-IL' : 'en-US', { timeZone: 'Asia/Jerusalem' })} · {label[item.status]}
          </div>
          {item.status === 'PENDING' && (isManager || item.user.id === userId) && (
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              {isManager && <Button size="sm" disabled={busy} onClick={() => onStatus(item.id, 'FULFILLED')}>{he ? 'נתתי את הפרס' : 'Prize given'}</Button>}
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => onStatus(item.id, 'CANCELLED')}>{he ? 'בטל והחזר נקודות' : 'Cancel and return points'}</Button>
            </div>
          )}
        </div>
      ))}
    </Card>
  )
}
