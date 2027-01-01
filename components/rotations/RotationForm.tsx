'use client'
import React, { useState } from 'react'
import Button from '@/components/ui/Button'
import { formInputStyle } from '@/components/ui/formStyles'
import { useLang } from '@/lib/language-context'

export type MemberOption = { id: string; name: string | null }
export type ActivityOption = { id: string; name: string; defaultPoints: number }
export type RotationInput = {
  title: string
  activityId?: string
  points: number
  frequency: 'DAILY' | 'WEEKLY'
  weekDay: number
  memberIds: string[]
}

// 1 is Monday, as in recurring payments; the list starts on Sunday, as the week does in Israel
const DAYS = [
  [7, 'ראשון', 'Sunday'], [1, 'שני', 'Monday'], [2, 'שלישי', 'Tuesday'], [3, 'רביעי', 'Wednesday'],
  [4, 'חמישי', 'Thursday'], [5, 'שישי', 'Friday'], [6, 'שבת', 'Saturday'],
] as const

export function RotationForm({ members, activities, busy, onSave }: {
  members: MemberOption[]
  activities: ActivityOption[]
  busy: boolean
  onSave: (values: RotationInput) => void
}) {
  const { lang } = useLang()
  const he = lang === 'he'
  const [activityId, setActivityId] = useState('')
  const [title, setTitle] = useState('')
  const [points, setPoints] = useState('10')
  const [frequency, setFrequency] = useState<'DAILY' | 'WEEKLY'>('DAILY')
  const [weekDay, setWeekDay] = useState(7)
  const [memberIds, setMemberIds] = useState<string[]>([])

  const toggle = (id: string) =>
    setMemberIds(ids => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])

  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        onSave({ title, activityId: activityId || undefined, points: Number(points), frequency, weekDay, memberIds })
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <select value={activityId} onChange={e => setActivityId(e.target.value)} style={formInputStyle} aria-label={he ? 'פעילות' : 'Activity'}>
        <option value="">{he ? 'מטלה חופשית' : 'Custom chore'}</option>
        {activities.map(a => <option key={a.id} value={a.id}>{a.name} (⭐ {a.defaultPoints})</option>)}
      </select>
      {!activityId && (
        <>
          <input required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} style={formInputStyle}
            placeholder={he ? 'מה המטלה? למשל: להוריד את הזבל' : 'What is the chore? e.g. take out the trash'} aria-label={he ? 'שם המטלה' : 'Chore name'} />
          <label style={{ fontSize: 13, fontWeight: 700 }}>
            {he ? 'נקודות' : 'Points'}
            <input required type="number" min={0} max={10000} step={1} value={points} onChange={e => setPoints(e.target.value)} style={{ ...formInputStyle, marginTop: 4 }} />
          </label>
        </>
      )}
      <select value={frequency} onChange={e => setFrequency(e.target.value as 'DAILY' | 'WEEKLY')} style={formInputStyle} aria-label={he ? 'תדירות' : 'Frequency'}>
        <option value="DAILY">{he ? 'מתחלף כל יום' : 'Changes every day'}</option>
        <option value="WEEKLY">{he ? 'מתחלף כל שבוע' : 'Changes every week'}</option>
      </select>
      {frequency === 'WEEKLY' && (
        <select value={weekDay} onChange={e => setWeekDay(Number(e.target.value))} style={formInputStyle} aria-label={he ? 'יום ההחלפה' : 'Day it changes'}>
          {DAYS.map(([value, heName, enName]) => <option key={value} value={value}>{he ? `מתחלף ביום ${heName}` : `Changes on ${enName}`}</option>)}
        </select>
      )}
      <div>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 6 }}>{he ? 'מי בתור? הקישו לפי הסדר' : 'Who takes turns? Tap in order'}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {members.map(m => {
            const position = memberIds.indexOf(m.id)
            return (
              <Button key={m.id} size="sm" variant={position >= 0 ? 'primary' : 'secondary'} onClick={() => toggle(m.id)}>
                {position >= 0 ? `${position + 1}. ` : ''}{m.name}
              </Button>
            )
          })}
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--color-muted)' }}>
        {he ? 'הראשון מתחיל עכשיו. תור שלא בוצע נסגר כשמתחיל התור הבא.' : 'The first person starts now. A turn that was not done closes when the next one starts.'}
      </p>
      <Button type="submit" fullWidth disabled={busy || memberIds.length < 2}>{he ? 'התחל תורנות' : 'Start rotation'}</Button>
    </form>
  )
}
