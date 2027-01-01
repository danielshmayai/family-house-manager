import React from 'react'

export type EventItem = {
  id: string
  eventType: string
  occurredAt: string
  points: number
  pendingPoints?: number | null
  metadata: string | null
  recordedBy: { id: string; name: string | null; email: string }
  activity: {
    id: string; name: string; icon: string | null; defaultPoints: number; categoryId: string
    category: { id: string; name: string; icon: string | null; color: string | null }
  } | null
}

export type TopActivity = {
  activityId: string | null
  count: number
  totalPoints: number
  activity: { id: string; name: string; icon: string | null; categoryId: string; category: { name: string; icon: string | null; color: string | null } } | null
}

export type PerUser = {
  userId: string; count: number; totalPoints: number
  user: { id: string; name: string | null; email: string } | null
}

export type Member = { id: string; name: string | null; email: string }

export type CategoryOption = { id: string; name: string; icon: string | null; color: string | null }

export type ActivityOption = { id: string; name: string; icon: string | null; categoryId: string }

export type ViewTab = 'timeline' | 'stats' | 'activities'

export const RANGE_PRESETS = [
  { key: 'today', labelEn: 'Today', labelHe: 'היום', icon: '📅' },
  { key: 'week', labelEn: 'This Week', labelHe: 'השבוע', icon: '📊' },
  { key: 'month', labelEn: 'This Month', labelHe: 'החודש', icon: '📆' },
  { key: 'all', labelEn: 'All Time', labelHe: 'כל הזמנים', icon: '🏆' },
] as const

export function getDateRange(preset: string): { startDate: string; endDate: string } {
  const now = new Date()
  const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).toISOString()

  switch (preset) {
    case 'today': {
      const s = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
      return { startDate: s.toISOString(), endDate }
    }
    case 'week': {
      const day = now.getDay()
      const diff = day === 0 ? 6 : day - 1 // Monday = start
      const s = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff, 0, 0, 0, 0)
      return { startDate: s.toISOString(), endDate }
    }
    case 'month': {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
      return { startDate: s.toISOString(), endDate }
    }
    default:
      return { startDate: '', endDate: '' }
  }
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })
}

export function formatDate(iso: string, lang: string) {
  return new Date(iso).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem',
  })
}

export function formatFullDate(iso: string, lang: string) {
  return new Date(iso).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jerusalem',
  })
}

export function groupByDay(events: EventItem[], lang: string): { date: string; label: string; events: EventItem[] }[] {
  const groups: Record<string, EventItem[]> = {}
  for (const ev of events) {
    const d = new Date(ev.occurredAt)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (!groups[key]) groups[key] = []
    groups[key].push(ev)
  }
  return Object.entries(groups)
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, events]) => ({
      date,
      label: formatFullDate(events[0].occurredAt, lang),
      events,
    }))
}

export const selectStyle: React.CSSProperties = {
  padding: '10px 12px',
  border: '2px solid #E5E7EB',
  borderRadius: '10px',
  fontSize: '13px',
  fontFamily: 'system-ui',
  fontWeight: '600',
  color: '#374151',
  background: 'white',
  cursor: 'pointer',
  outline: 'none',
  boxSizing: 'border-box' as const,
  width: '100%',
}
