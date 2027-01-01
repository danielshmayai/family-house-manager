'use client'
import React, { useCallback, useEffect, useState } from 'react'
import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useLang } from '@/lib/language-context'
import { formatMoney } from './shared'

type Goal = { id: string; name: string; target: number }

/** What I am saving for, measured against my balance. */
export function GoalsCard({ balance, inputStyle }: { balance: number; inputStyle: React.CSSProperties }) {
  const { lang } = useLang()
  const { confirm, alertDialog } = useConfirm()
  const he = lang === 'he'
  const [goals, setGoals] = useState<Goal[]>([])
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch('/api/goals').catch(() => null)
    if (res?.ok) setGoals((await res.json()).goals)
  }, [])

   
  useEffect(() => { void load() }, [load])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, target }),
    }).catch(() => null)
    setSaving(false)
    if (!res?.ok) {
      const full = res?.status === 409
      await alertDialog({ title: full ? (he ? 'אפשר עד 10 יעדים' : 'Up to 10 goals') : (he ? 'היעד לא נשמר. נסו שוב.' : 'Not saved. Try again.') })
      return
    }
    setName(''); setTarget(''); setAdding(false)
    await load()
  }

  async function remove(goal: Goal) {
    if (!(await confirm({ title: he ? `למחוק את היעד "${goal.name}"?` : `Delete the goal "${goal.name}"?`, danger: true }))) return
    await fetch(`/api/goals?id=${goal.id}`, { method: 'DELETE' }).catch(() => null)
    await load()
  }

  return (
    <Card padding="sm">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h2 style={{ margin: 0, fontWeight: 700, fontSize: 'clamp(13px,3.5vw,15px)' }}>🎯 {he ? 'יעדי חיסכון' : 'Savings goals'}</h2>
        <Button size="sm" variant="secondary" onClick={() => setAdding(v => !v)}>
          {adding ? (he ? 'ביטול' : 'Cancel') : (he ? '+ יעד' : '+ Goal')}
        </Button>
      </div>

      {adding && (
        <form onSubmit={add} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
          <input required maxLength={80} value={name} onChange={e => setName(e.target.value)} style={inputStyle}
            placeholder={he ? 'על מה חוסכים?' : 'What are you saving for?'} aria-label={he ? 'שם היעד' : 'Goal name'} />
          <input required type="number" min={0.01} step={0.01} max={100000} value={target} onChange={e => setTarget(e.target.value)} style={inputStyle}
            placeholder={he ? 'כמה צריך? ₪' : 'How much? ₪'} aria-label={he ? 'סכום היעד' : 'Goal amount'} />
          <Button type="submit" fullWidth disabled={saving}>{he ? 'שמור יעד' : 'Save goal'}</Button>
        </form>
      )}

      {goals.map(goal => {
        const percent = Math.min(100, Math.max(0, Math.floor((balance / goal.target) * 100)))
        return (
          <div key={goal.id} style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 14 }}>{goal.name}</span>
              <span style={{ fontSize: 13, color: 'var(--color-muted)' }}>
                {balance >= goal.target
                  ? `🎉 ${he ? 'הגעתם ליעד!' : 'Goal reached!'}`
                  : he ? `חסרים ${formatMoney(goal.target - balance)}` : `${formatMoney(goal.target - balance)} to go`}
              </span>
              <Button size="sm" variant="ghost" onClick={() => remove(goal)} aria-label={he ? `מחק את ${goal.name}` : `Delete ${goal.name}`}>✕</Button>
            </div>
            <div role="progressbar" aria-label={goal.name} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}
              style={{ background: 'var(--color-line)', borderRadius: 99, height: 10, overflow: 'hidden' }}>
              <div style={{ width: `${percent}%`, height: '100%', background: percent === 100 ? 'var(--color-success)' : 'var(--gradient-brand)' }} />
            </div>
          </div>
        )
      })}
      {goals.length === 0 && !adding && (
        <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--color-muted)' }}>
          {he ? 'הוסיפו משהו שאתם חוסכים עבורו ותראו כמה עוד חסר.' : 'Add something you are saving for and see how much is left.'}
        </p>
      )}
    </Card>
  )
}
