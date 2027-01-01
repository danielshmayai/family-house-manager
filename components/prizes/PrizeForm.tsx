'use client'
import React, { useState } from 'react'
import Button from '@/components/ui/Button'
import { formInputStyle } from '@/components/ui/formStyles'
import { useLang } from '@/lib/language-context'

export type Prize = { id: string; name: string; icon: string; pointsCost: number }

const ICONS = ['🎁', '🎬', '🍕', '🍦', '📱', '🎮', '🎲', '🏊', '🛍️', '🌙']

export function PrizeForm({ prize, busy, onSave }: {
  prize: Prize | null
  busy: boolean
  onSave: (values: Omit<Prize, 'id'>) => void
}) {
  const { lang } = useLang()
  const he = lang === 'he'
  const [name, setName] = useState(prize?.name ?? '')
  const [icon, setIcon] = useState(prize?.icon ?? ICONS[0])
  const [cost, setCost] = useState(String(prize?.pointsCost ?? ''))

  return (
    <form
      onSubmit={e => { e.preventDefault(); onSave({ name, icon, pointsCost: Number(cost) }) }}
      style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {ICONS.map(option => (
          <button key={option} type="button" aria-pressed={icon === option} aria-label={option} onClick={() => setIcon(option)}
            style={{ fontSize: 22, borderRadius: 10, cursor: 'pointer', background: 'var(--color-surface)', border: `2px solid ${icon === option ? 'var(--color-brand)' : 'transparent'}` }}>
            {option}
          </button>
        ))}
      </div>
      <input required maxLength={80} value={name} onChange={e => setName(e.target.value)} style={formInputStyle}
        placeholder={he ? 'שם הפרס' : 'Prize name'} aria-label={he ? 'שם הפרס' : 'Prize name'} />
      <input required type="number" min={1} max={1000000} step={1} value={cost} onChange={e => setCost(e.target.value)} style={formInputStyle}
        placeholder={he ? 'מחיר בנקודות' : 'Cost in points'} aria-label={he ? 'מחיר בנקודות' : 'Cost in points'} />
      <Button type="submit" fullWidth disabled={busy}>{he ? 'שמור' : 'Save'}</Button>
    </form>
  )
}
