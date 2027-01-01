'use client'
import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLang } from '@/lib/language-context'
import Sheet from '@/components/ui/Sheet'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { EventItem, TopActivity, PerUser, Member, CategoryOption, ActivityOption, ViewTab, RANGE_PRESETS, getDateRange, groupByDay } from '@/components/history/shared'
import { HistoryFilters } from '@/components/history/HistoryFilters'
import { EventDetailModal } from '@/components/history/EventDetailModal'
import { TopActivities } from '@/components/history/TopActivities'
import { HistoryStats } from '@/components/history/HistoryStats'
import { HistoryTimeline } from '@/components/history/HistoryTimeline'

export default function HistoryPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { lang } = useLang()
  const isHe = lang === 'he'
  const { confirm, alertDialog } = useConfirm()

  const [loading, setLoading] = useState(true)
  const [events, setEvents] = useState<EventItem[]>([])
  const [total, setTotal] = useState(0)
  const [topActivities, setTopActivities] = useState<TopActivity[]>([])
  const [perUser, setPerUser] = useState<PerUser[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [activities, setActivities] = useState<ActivityOption[]>([])

  const [range, setRange] = useState<string>('month')
  const [filterUser, setFilterUser] = useState(() => searchParams?.get('userId') ?? '')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterActivity, setFilterActivity] = useState('')
  const [viewTab, setViewTab] = useState<ViewTab>('timeline')
  const [expandedDay, setExpandedDay] = useState<string | null>(null)
  const [detailModal, setDetailModal] = useState<EventItem | null>(null)
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [reverting, setReverting] = useState<string | null>(null)
  const [showFilterSheet, setShowFilterSheet] = useState(false)

  const sessionUser = session?.user as any
  const isManagerOrAdmin = sessionUser?.role === 'ADMIN' || sessionUser?.role === 'MANAGER'

  function canCancelEvent(ev: EventItem): boolean {
    if (!sessionUser) return false
    if (isManagerOrAdmin) return true
    return ev.recordedBy.id === sessionUser.id
  }

  async function cancelEvent(ev: EventItem, e?: React.MouseEvent) {
    e?.stopPropagation()
    const activityName = ev.activity?.name || ev.eventType
    const confirmed = await confirm({
      title: isHe ? `לבטל את "${activityName}"?` : `Undo "${activityName}"?`,
      message: isHe
        ? `זה יסיר ${ev.points} נקודות ויסמן כלא בוצע.`
        : `This will remove ${ev.points} points and mark it as not done.`,
      danger: true,
    })
    if (!confirmed) return

    setReverting(ev.id)
    try {
      const res = await fetch(`/api/events?id=${ev.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || 'Failed to cancel')
      }
      setDetailModal(null)
      await fetchHistory()
    } catch (err: any) {
      alertDialog({ title: isHe ? 'שגיאה' : 'Error', message: err.message })
    } finally {
      setReverting(null)
    }
  }

  const fetchHistory = useCallback(async () => {
    if (!sessionUser?.householdId) return
    setLoading(true)
    setFetchError(null)
    try {
      const { startDate, endDate } = getDateRange(range)
      const params = new URLSearchParams()
      if (startDate) params.set('startDate', startDate)
      if (endDate) params.set('endDate', endDate)
      if (filterUser) params.set('userId', filterUser)
      if (filterActivity) params.set('activityId', filterActivity)
      else if (filterCategory) params.set('categoryId', filterCategory)
      params.set('limit', '500')

      const res = await fetch(`/api/events/history?${params}`)
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}))
        const msg = `HTTP ${res.status}: ${errBody?.detail || errBody?.error || res.statusText}`
        console.error('[History] API error:', msg, errBody)
        setFetchError(msg)
        return
      }
      const data = await res.json()
      if (!data.events) {
        const msg = 'Response missing events field: ' + JSON.stringify(Object.keys(data))
        console.error('[History]', msg)
        setFetchError(msg)
        return
      }
      setEvents(data.events)
      setTotal(data.total)
      setTopActivities(data.topActivities)
      setPerUser(data.perUser)
      setMembers(data.members)
      setCategories(data.categories ?? [])
      setActivities(data.activities ?? [])
    } catch (err: any) {
      const msg = err?.message ?? String(err)
      console.error('[History] fetchHistory exception:', msg)
      setFetchError(msg)
    } finally {
      setLoading(false)
    }
  }, [sessionUser?.householdId, range, filterUser, filterCategory, filterActivity])

  useEffect(() => {
    if (status === 'loading') return
    if (status === 'unauthenticated') { router.push('/auth/login'); return }
    fetchHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, fetchHistory])

  const filteredActivities = useMemo(
    () => filterCategory ? activities.filter(a => a.categoryId === filterCategory) : activities,
    [activities, filterCategory]
  )
  const grouped = useMemo(() => groupByDay(events, lang), [events, lang])
  const totalPoints = useMemo(() => events.reduce((s, e) => s + e.points, 0), [events])
  const activeFilterCount = [filterUser, filterCategory, filterActivity].filter(Boolean).length

  if (status === 'loading' || loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(180deg, #F9FAFB 0%, #F3F4F6 100%)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>📜</div>
          <div style={{ color: '#6B7280', fontWeight: '600' }}>{isHe ? '...טוען היסטוריה' : 'Loading history...'}</div>
        </div>
      </div>
    )
  }

  return (
    <div dir={isHe ? 'rtl' : 'ltr'} style={{
      minHeight: '100vh', background: 'linear-gradient(180deg, #F9FAFB 0%, #F3F4F6 100%)',
      fontFamily: 'system-ui', paddingBottom: '100px',
    }}>
      <div style={{ maxWidth: '700px', margin: '0 auto', padding: 'clamp(16px, 4vw, 24px)' }}>

        {/* ── Header ── */}
        <div style={{ marginBottom: '20px', textAlign: 'center' }}>
          <h1 style={{ fontSize: 'clamp(24px, 6vw, 32px)', fontWeight: '900', color: '#1F2937', margin: '0 0 4px' }}>
            📜 {isHe ? 'היסטוריית פעילויות' : 'Activity History'}
          </h1>
          <p style={{ color: '#6B7280', fontSize: 'clamp(13px, 3vw, 15px)', margin: 0 }}>
            {isHe ? 'מה קרה, מתי ועל ידי מי' : 'What happened, when, and by whom'}
          </p>
        </div>

        {/* ── Range Tabs ── */}
        <div style={{
          display: 'flex', gap: '6px', marginBottom: '16px',
          overflowX: 'auto', WebkitOverflowScrolling: 'touch',
          padding: '2px',
        }}>
          {RANGE_PRESETS.map(r => (
            <button key={r.key} onClick={() => setRange(r.key)}
              style={{
                flex: '1 0 auto', padding: '10px 14px',
                background: range === r.key
                  ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
                  : 'white',
                color: range === r.key ? 'white' : '#374151',
                border: range === r.key ? 'none' : '2px solid #E5E7EB',
                borderRadius: '12px', fontSize: 'clamp(12px, 3vw, 14px)',
                fontWeight: '700', cursor: 'pointer', whiteSpace: 'nowrap',
                boxShadow: range === r.key ? '0 4px 12px rgba(102,126,234,0.3)' : 'none',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {r.icon} {isHe ? r.labelHe : r.labelEn}
            </button>
          ))}
        </div>

        {/* ── Filter button + inline stats ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <button
            onClick={() => setShowFilterSheet(true)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '6px',
              padding: '9px 16px', borderRadius: '12px',
              background: activeFilterCount > 0 ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : 'white',
              color: activeFilterCount > 0 ? 'white' : '#374151',
              border: activeFilterCount > 0 ? 'none' : '2px solid #E5E7EB',
              fontSize: 'clamp(12px, 3vw, 14px)', fontWeight: '700', cursor: 'pointer',
              WebkitTapHighlightColor: 'transparent', fontFamily: 'inherit',
            }}
          >
            ⚙ {isHe ? 'סינון' : 'Filter'}
            {activeFilterCount > 0 && (
              <span style={{ background: 'rgba(255,255,255,0.3)', borderRadius: '999px', padding: '1px 8px', fontSize: '11px', fontWeight: '800' }}>
                {activeFilterCount}
              </span>
            )}
          </button>
          <span style={{ fontSize: 'clamp(12px, 3.2vw, 14px)', color: '#6B7280', fontWeight: '600' }}>
            📋 {total} {isHe ? 'פעילויות' : 'activities'} · ⭐ {totalPoints} · 👥 {perUser.length}
          </span>
        </div>

        {/* ── Error banner ── */}
        {fetchError && (
          <div style={{
            background: 'var(--color-danger-bg)', borderRadius: '10px',
            padding: '12px 14px', marginBottom: '12px', fontSize: '13px',
            color: 'var(--color-danger)', fontWeight: '600',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8,
          }}>
            <span>{isHe ? 'לא הצלחנו לטעון את ההיסטוריה. נסו שוב.' : "Couldn't load history. Please try again."}</span>
            <button
              onClick={() => fetchHistory()}
              style={{ background: 'var(--color-danger)', color: '#fff', border: 'none', borderRadius: 8, padding: '6px 12px', fontWeight: 700, fontSize: 12, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}
            >
              {isHe ? 'נסה שוב' : 'Retry'}
            </button>
          </div>
        )}

        {/* ── View Tabs ── */}
        <div style={{
          display: 'flex', gap: '4px', marginBottom: '16px',
          background: '#F3F4F6', borderRadius: '14px', padding: '4px',
        }}>
          {([
            { key: 'timeline' as ViewTab, icon: '📅', labelEn: 'Timeline', labelHe: 'ציר זמן' },
            { key: 'stats' as ViewTab, icon: '📊', labelEn: 'Users', labelHe: 'משתמשים' },
            { key: 'activities' as ViewTab, icon: '🏅', labelEn: 'Top Activities', labelHe: 'פעילויות מובילות' },
          ]).map(tab => (
            <button key={tab.key} onClick={() => setViewTab(tab.key)}
              style={{
                flex: 1, padding: '10px 8px',
                background: viewTab === tab.key ? 'white' : 'transparent',
                color: viewTab === tab.key ? '#1F2937' : '#9CA3AF',
                border: 'none', borderRadius: '10px',
                fontSize: 'clamp(11px, 3vw, 13px)', fontWeight: '700',
                cursor: 'pointer',
                boxShadow: viewTab === tab.key ? '0 2px 8px rgba(0,0,0,0.08)' : 'none',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              {tab.icon} {isHe ? tab.labelHe : tab.labelEn}
            </button>
          ))}
        </div>

        {/* ── Content ── */}
        {events.length === 0 ? (
          <div style={{
            textAlign: 'center', padding: '48px 20px',
            background: 'white', borderRadius: '16px',
            border: '2px solid #E5E7EB',
          }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔍</div>
            <div style={{ fontSize: '16px', fontWeight: '700', color: '#374151', marginBottom: '4px' }}>
              {isHe ? 'אין פעילויות בטווח זה' : 'No activities in this range'}
            </div>
            <div style={{ fontSize: '13px', color: '#9CA3AF' }}>
              {isHe ? 'נסו לשנות את הפילטרים או טווח הזמן' : 'Try changing filters or time range'}
            </div>
          </div>
        ) : (
          <>
            {/* ── Timeline Tab ── */}
            {viewTab === 'timeline' && (
              <HistoryTimeline
                grouped={grouped}
                expandedDay={expandedDay}
                setExpandedDay={setExpandedDay}
                isHe={isHe}
                setDetailModal={setDetailModal}
                canCancelEvent={canCancelEvent}
                cancelEvent={cancelEvent}
                reverting={reverting}
              />
            )}

            {/* ── Users Stats Tab ── */}
            {viewTab === 'stats' && (
              <HistoryStats
                perUser={perUser}
                setFilterUser={setFilterUser}
                setViewTab={setViewTab}
                sessionUser={sessionUser}
                lang={lang}
                isHe={isHe}
              />
            )}

            {/* ── Top Activities Tab ── */}
            {viewTab === 'activities' && (
              <TopActivities
                topActivities={topActivities}
                setFilterActivity={setFilterActivity}
                setViewTab={setViewTab}
                isHe={isHe}
              />
            )}
          </>
        )}
      </div>

      {/* ── Detail Modal ── */}
      {detailModal && (
        <EventDetailModal
          setDetailModal={setDetailModal}
          detailModal={detailModal}
          isHe={isHe}
          lang={lang}
          canCancelEvent={canCancelEvent}
          cancelEvent={cancelEvent}
          reverting={reverting}
        />
      )}

      {/* ── Filter Sheet ── */}
      <Sheet open={showFilterSheet} onClose={() => setShowFilterSheet(false)} title={isHe ? '⚙ סינון' : '⚙ Filter'}>
        <HistoryFilters
          isHe={isHe}
          filterUser={filterUser}
          setFilterUser={setFilterUser}
          members={members}
          filterCategory={filterCategory}
          setFilterCategory={setFilterCategory}
          setFilterActivity={setFilterActivity}
          categories={categories}
          filterActivity={filterActivity}
          filteredActivities={filteredActivities}
          activeFilterCount={activeFilterCount}
          setShowFilterSheet={setShowFilterSheet}
        />
      </Sheet>
    </div>
  )
}
