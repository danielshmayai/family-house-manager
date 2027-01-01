'use client'
import React, { useCallback, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { RotationForm, type ActivityOption, type MemberOption, type RotationInput } from '@/components/rotations/RotationForm'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import EmptyState from '@/components/ui/EmptyState'
import PageHeader from '@/components/ui/PageHeader'
import Sheet from '@/components/ui/Sheet'
import { useLang } from '@/lib/language-context'

type Rotation = {
  id: string
  title: string
  points: number
  frequency: 'DAILY' | 'WEEKLY'
  nextIndex: number
  nextRunAt: string
  isActive: boolean
  activity: { defaultPoints: number } | null
  members: { userId: string; user: { name: string | null } }[]
}

export default function RotationsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { lang } = useLang()
  const { confirm, alertDialog } = useConfirm()
  const he = lang === 'he'
  const [rotations, setRotations] = useState<Rotation[] | null>(null)
  const [members, setMembers] = useState<MemberOption[]>([])
  const [activities, setActivities] = useState<ActivityOption[]>([])
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)

  const user = session?.user as { role: string; householdId: string } | undefined
  const isManager = user?.role === 'ADMIN' || user?.role === 'MANAGER'
  const householdId = user?.householdId

  const load = useCallback(async () => {
    const res = await fetch('/api/rotations').catch(() => null)
    if (res?.ok) setRotations(await res.json())
  }, [])

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login')
    if (status !== 'authenticated') return
    if (!isManager) { router.push('/more'); return }
     
    void load()
    void Promise.all([
      fetch(`/api/users?householdId=${householdId}`).then(r => r.ok ? r.json() : []),
      fetch('/api/activities').then(r => r.ok ? r.json() : []),
    ]).then(([people, chores]) => { setMembers(people); setActivities(chores) }).catch(() => {})
  }, [status, isManager, householdId, router, load])

  async function send(method: string, body?: object, id?: string): Promise<boolean> {
    setBusy(true)
    const res = await fetch(`/api/rotations${id ? `?id=${id}` : ''}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    }).catch(() => null)
    await load()
    setBusy(false)
    if (!res?.ok) await alertDialog({ title: he ? 'הפעולה לא נשמרה. נסו שוב.' : 'Not saved. Try again.' })
    return !!res?.ok
  }

  async function create(values: RotationInput) {
    if (await send('POST', values)) setAdding(false)
  }

  async function remove(rotation: Rotation) {
    const ok = await confirm({
      title: he ? `למחוק את התורנות "${rotation.title}"?` : `Delete the rotation "${rotation.title}"?`,
      message: he ? 'משימות שכבר חולקו יישארו.' : 'Chores already given stay.',
      danger: true,
    })
    if (ok) await send('DELETE', undefined, rotation.id)
  }

  if (!isManager || !rotations) {
    return <p style={{ padding: 40, textAlign: 'center', color: 'var(--color-muted)' }}>{he ? 'טוען...' : 'Loading...'}</p>
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-surface)' }}>
      <PageHeader title={`🔄 ${he ? 'תורנות' : 'Chore rotation'}`} subtitle={he ? 'מטלה שעוברת לבד לבא בתור' : 'A chore that passes to the next person by itself'} />
      <div style={{ maxWidth: 'var(--page-max-width)', margin: '0 auto', padding: 'clamp(16px,4vw,24px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Button fullWidth onClick={() => setAdding(true)}>+ {he ? 'תורנות חדשה' : 'New rotation'}</Button>

        {rotations.length === 0 && (
          <EmptyState icon="🔄" title={he ? 'אין עדיין תורנויות' : 'No rotations yet'}
            hint={he ? 'למשל: הורדת הזבל, כל יום מישהו אחר' : 'For example: taking out the trash, someone else every day'} />
        )}

        {rotations.map(rotation => {
          const count = rotation.members.length
          // nextIndex points at who comes next, so the one before it is on duty now
          const current = count ? (rotation.nextIndex - 1 + count) % count : -1
          const next = new Date(rotation.nextRunAt).toLocaleDateString(he ? 'he-IL' : 'en-US', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'Asia/Jerusalem' })
          return (
            <Card key={rotation.id} padding="sm" style={{ opacity: rotation.isActive ? 1 : 0.65 }}>
              <div style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{rotation.title}</div>
              <div style={{ fontSize: 13, color: 'var(--color-muted)' }}>
                ⭐ {rotation.activity?.defaultPoints ?? rotation.points} · {rotation.frequency === 'DAILY' ? (he ? 'כל יום' : 'Every day') : (he ? 'כל שבוע' : 'Every week')}
                {' · '}{rotation.isActive ? (he ? `מתחלף ב${next}` : `Changes ${next}`) : (he ? 'מושהית' : 'Paused')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '10px 0' }}>
                {rotation.members.map((m, i) => (
                  <span key={m.userId} style={{
                    padding: '5px 12px', borderRadius: 99, fontSize: 13, fontWeight: 700,
                    background: i === current ? 'var(--gradient-brand)' : 'var(--color-surface)',
                    color: i === current ? '#fff' : 'var(--color-ink)',
                  }}>{i + 1}. {m.user.name}</span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => send('PUT', { id: rotation.id, isActive: !rotation.isActive })}>
                  {rotation.isActive ? (he ? 'השהה' : 'Pause') : (he ? 'הפעל' : 'Resume')}
                </Button>
                <Button size="sm" variant="danger" disabled={busy} onClick={() => remove(rotation)}>{he ? 'מחק' : 'Delete'}</Button>
              </div>
            </Card>
          )
        })}
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title={he ? 'תורנות חדשה' : 'New rotation'}>
        <RotationForm members={members} activities={activities} busy={busy} onSave={create} />
      </Sheet>
    </div>
  )
}
