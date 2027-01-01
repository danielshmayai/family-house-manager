'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { PrizeForm, type Prize } from '@/components/prizes/PrizeForm'
import { RedemptionList, type Redemption } from '@/components/prizes/RedemptionList'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import EmptyState from '@/components/ui/EmptyState'
import PageHeader from '@/components/ui/PageHeader'
import Sheet from '@/components/ui/Sheet'
import { useLang } from '@/lib/language-context'

type Store = { prizes: Prize[]; redemptions: Redemption[]; availablePoints: number }

export default function PrizesPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { lang } = useLang()
  const { confirm, alertDialog } = useConfirm()
  const he = lang === 'he'
  const [store, setStore] = useState<Store | null>(null)
  const [editing, setEditing] = useState<Prize | 'new' | null>(null)
  const [busy, setBusy] = useState(false)

  const user = session?.user as { id: string; role: string } | undefined
  const isManager = user?.role === 'ADMIN' || user?.role === 'MANAGER'

  const load = useCallback(async () => {
    const res = await fetch('/api/prizes').catch(() => null)
    if (res?.ok) setStore(await res.json())
  }, [])

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login')
     
    if (status === 'authenticated') void load()
  }, [status, router, load])

  /** Sends a change, shows a problem if there is one, and reloads the store either way. */
  async function send(method: string, url: string, body?: object): Promise<boolean> {
    setBusy(true)
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    }).catch(() => null)
    await load()
    setBusy(false)
    if (!res?.ok) await alertDialog({ title: he ? 'הפעולה לא נשמרה. נסו שוב.' : 'Not saved. Try again.' })
    return !!res?.ok
  }

  async function redeem(prize: Prize) {
    const ok = await confirm({
      title: he ? `לבחור ב"${prize.name}"?` : `Get "${prize.name}"?`,
      message: he ? `${prize.pointsCost} נקודות יירדו לך. הורה ייתן לך את הפרס.` : `This uses ${prize.pointsCost} points. A parent will give you the prize.`,
    })
    if (ok) await send('POST', '/api/prize-redemptions', { prizeId: prize.id })
  }

  async function remove(prize: Prize) {
    const ok = await confirm({
      title: he ? `למחוק את "${prize.name}"?` : `Delete "${prize.name}"?`,
      message: he ? 'פרסים שכבר נבחרו יישארו.' : 'Prizes already chosen stay.',
      danger: true,
    })
    if (ok) await send('DELETE', `/api/prizes?id=${prize.id}`)
  }

  async function save(values: Omit<Prize, 'id'>) {
    const saved = editing === 'new'
      ? await send('POST', '/api/prizes', values)
      : await send('PUT', '/api/prizes', { ...values, id: editing?.id })
    if (saved) setEditing(null)
  }

  if (!user || !store) {
    return <p style={{ padding: 40, textAlign: 'center', color: 'var(--color-muted)' }}>{he ? 'טוען...' : 'Loading...'}</p>
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-surface)' }}>
      <PageHeader
        title={`🎁 ${he ? 'חנות פרסים' : 'Prize store'}`}
        subtitle={he ? `יש לך ${store.availablePoints} נקודות` : `You have ${store.availablePoints} points`}
      />
      <div style={{ maxWidth: 'var(--page-max-width)', margin: '0 auto', padding: 'clamp(16px,4vw,24px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {isManager && <Button fullWidth onClick={() => setEditing('new')}>+ {he ? 'פרס חדש' : 'New prize'}</Button>}

        {store.prizes.length === 0 && (
          <EmptyState
            icon="🎁"
            title={he ? 'אין עדיין פרסים' : 'No prizes yet'}
            hint={isManager
              ? (he ? 'למשל: ערב סרט, בחירת ארוחת ערב, חצי שעת מסך' : 'For example: movie night, choosing dinner, extra screen time')
              : (he ? 'בקשו מההורים להוסיף פרס' : 'Ask your parents to add one')}
          />
        )}

        {store.prizes.map(prize => {
          const missing = prize.pointsCost - store.availablePoints
          return (
            <Card key={prize.id} padding="sm">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 32 }} aria-hidden="true">{prize.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{prize.name}</div>
                  <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>⭐ {prize.pointsCost}</div>
                </div>
                <Button size="sm" disabled={busy || missing > 0} onClick={() => redeem(prize)}>
                  {missing > 0 ? (he ? `חסרות ${missing}` : `${missing} more`) : (he ? 'אני רוצה' : 'Get it')}
                </Button>
              </div>
              {isManager && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(prize)}>{he ? 'ערוך' : 'Edit'}</Button>
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => remove(prize)}>{he ? 'מחק' : 'Delete'}</Button>
                </div>
              )}
            </Card>
          )
        })}

        <RedemptionList
          items={store.redemptions}
          isManager={isManager}
          userId={user.id}
          busy={busy}
          onStatus={(id, next) => send('PATCH', '/api/prize-redemptions', { id, status: next })}
        />
      </div>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? (he ? 'פרס חדש' : 'New prize') : (he ? 'עריכת פרס' : 'Edit prize')}>
        {editing && <PrizeForm prize={editing === 'new' ? null : editing} busy={busy} onSave={save} />}
      </Sheet>
    </div>
  )
}
