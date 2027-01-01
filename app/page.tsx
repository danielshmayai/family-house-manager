"use client"
import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import IconDisplay from '@/components/IconDisplay'
import WhatsNewModal from '@/components/WhatsNewModal'
import NotificationBell, { refreshNotifications } from '@/components/NotificationBell'
import { useLang } from '@/lib/language-context'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { t } from '@/lib/i18n'
import { LATEST_VERSION, WHATS_NEW_STORAGE_KEY } from '@/lib/changelog'
import { Category, Activity, FamilyMember, EventItem } from '@/components/home/shared'
import { CompleteActivityModal } from '@/components/home/CompleteActivityModal'
import { ActivityDetailModal } from '@/components/home/ActivityDetailModal'
import { ApprovalsCard } from '@/components/home/ApprovalsCard'
import { ActivityList } from '@/components/home/ActivityList'
import { CategoryGrid } from '@/components/home/CategoryGrid'
import { ActingAsPicker } from '@/components/home/ActingAsPicker'
import { TodayProgress } from '@/components/home/TodayProgress'
import { GuestWelcome } from '@/components/home/GuestWelcome'
import { GuestHeader } from '@/components/home/GuestHeader'

export default function HomePage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { lang } = useLang()
  const { confirm, alertDialog } = useConfirm()
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null)
  const [events, setEvents] = useState<EventItem[]>([])
  const [loading, setLoading] = useState(false)
  const [completing, setCompleting] = useState<string | null>(null)
  const [reverting, setReverting] = useState<string | null>(null)
  const [toast, setToast] = useState<{ msg: string; emoji: string } | null>(null)
  const [noteModal, setNoteModal] = useState<{ activity: Activity } | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const [photoInput, setPhotoInput] = useState<string | null>(null)
  const [viewModal, setViewModal] = useState<{ activity: Activity; note?: string; photo?: string } | null>(null)
  const [householdMembers, setHouseholdMembers] = useState<FamilyMember[]>([])
  const [proxyUserId, setProxyUserId] = useState<string | null>(null)
  const [showWhatsNew, setShowWhatsNew] = useState(false)

  const sessionUser = session?.user as any
  const householdId = sessionUser?.householdId
  const userId = sessionUser?.id
  const userRole = sessionUser?.role
  const isManager = userRole === 'ADMIN' || userRole === 'MANAGER'

  const loadData = useCallback(async () => {
    setLoading(true)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    try {
      const params = new URLSearchParams()
      if (householdId) params.set('householdId', householdId)

      const eventsParams = new URLSearchParams()
      if (householdId) eventsParams.set('householdId', householdId)
      const targetUserId = proxyUserId || userId
      if (targetUserId) eventsParams.set('recordedById', targetUserId)

      const [categoriesRes, eventsRes] = await Promise.all([
        fetch(`/api/categories?${params}`, { signal: controller.signal }),
        fetch(`/api/events/today?${eventsParams}`, { signal: controller.signal }).catch(() => ({ json: async () => [] }))
      ])
      clearTimeout(timeout)

      const categoriesData = await categoriesRes.json()
      const eventsData = await eventsRes.json()

      const cats = Array.isArray(categoriesData) ? categoriesData : []
      setCategories(cats)
      if (cats.length > 0) {
        setSelectedCategory(prev => {
          if (prev) {
            const refreshed = cats.find((c: Category) => c.id === prev.id)
            return refreshed || prev
          }
          return null  // stay on overview; user picks a category
        })
      }

      setEvents(Array.isArray(eventsData) ? eventsData : [])
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoading(false)
    }
  }, [householdId, userId, proxyUserId])

  useEffect(() => {
    if (status === 'loading') return
    if (status === 'authenticated') {
      loadData()
      const lastSeen = localStorage.getItem(WHATS_NEW_STORAGE_KEY)
      if (lastSeen !== LATEST_VERSION) setShowWhatsNew(true)
    }
  }, [status, loadData])

  useEffect(() => {
    if (!isManager || !householdId) return
    fetch(`/api/users?householdId=${householdId}`)
      .then(r => r.json())
      .then(data => setHouseholdMembers(Array.isArray(data) ? data : []))
      .catch(() => {})
  }, [isManager, householdId])

  function handleActivityTap(activity: Activity) {
    if (activity.requiresNote || activity.requiresPhoto) {
      setNoteInput('')
      setPhotoInput(null)
      setNoteModal({ activity })
    } else {
      completeActivity(activity)
    }
  }

  async function completeActivity(activity: Activity, note?: string, photo?: string) {
    setCompleting(activity.id)

    try {
      const now = new Date()
      const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
      const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)

      const payload: any = {
        eventType: 'ACTIVITY_COMPLETED',
        recordedById: proxyUserId || userId,
        activityId: activity.id,
        points: activity.defaultPoints,
        householdId,
        dayStart: dayStart.toISOString(),
        dayEnd: dayEnd.toISOString()
      }

      if (note || photo) {
        const meta: any = {}
        if (note) meta.note = note
        if (photo) meta.photo = photo
        payload.metadata = JSON.stringify(meta)
      }

      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) {
        const error = await res.json()
        if (res.status === 409) {
          showToastMessage(t(lang, 'alreadyDoneToday'), '✅')
        } else {
          throw new Error(error.error || 'Failed to complete activity')
        }
        setCompleting(null)
        return
      }

      await loadData()
      refreshNotifications()
      const recorded: EventItem = await res.json()
      if (recorded.pendingPoints != null) showToastMessage(t(lang, 'waitingApproval'), '⏳')
      else showToastMessage(`+${activity.defaultPoints} ${t(lang, 'pointsUnit')}`, activity.icon || '⭐')
    } catch (err: any) {
      alertDialog({ title: lang === 'he' ? 'שגיאה' : 'Error', message: err.message })
    } finally {
      setCompleting(null)
    }
  }

  function showToastMessage(msg: string, emoji: string) {
    setToast({ msg, emoji })
    setTimeout(() => setToast(null), 2500)
  }

  async function revertEvent(eventId: string, activityName: string, points: number) {
    const [confirmTitle, ...confirmRest] = t(lang, 'undoConfirm')(activityName, points).split('\n\n')
    if (!(await confirm({ title: confirmTitle, message: confirmRest.join('\n\n'), danger: true }))) return

    setReverting(eventId)
    try {
      const res = await fetch(`/api/events?id=${eventId}`, { method: 'DELETE' })

      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || 'Failed to revert')
      }

      await loadData()
      refreshNotifications()
      showToastMessage(t(lang, 'revertedMsg')(points), '↩️')
    } catch (err: any) {
      alertDialog({ title: lang === 'he' ? 'שגיאה' : 'Error', message: err.message })
    } finally {
      setReverting(null)
    }
  }

  function isActivityCompletedToday(activityId: string): boolean {
    return events.some(e => e.activityId === activityId)
  }

  const todayActivities = selectedCategory?.activities?.filter(a => a.isActive) || []
  const completedToday = events.filter(e => e.activityId).length
  const totalPointsToday = events.reduce((sum, e) => sum + (e.points || 0), 0)

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(180deg, #F9FAFB 0%, #F3F4F6 100%)',
      fontFamily: 'system-ui',
      paddingBottom: sessionUser ? '90px' : '0'
    }}>
      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'linear-gradient(135deg, #10B981, #059669)',
          color: 'white',
          padding: '14px 28px',
          borderRadius: '16px',
          boxShadow: '0 8px 24px rgba(16,185,129,0.4)',
          fontWeight: '700',
          zIndex: 10000,
          fontSize: '16px',
          whiteSpace: 'nowrap'
        }}>
          {toast.emoji} {toast.msg}
        </div>
      )}

      {/* ─── Header ─── */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: 'clamp(16px, 4vw, 24px) clamp(16px, 4vw, 24px) clamp(28px, 7vw, 40px)',
        boxShadow: '0 4px 16px rgba(102,126,234,0.3)'
      }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>

          {/* Unauthenticated header */}
          {status !== 'authenticated' && (
            <GuestHeader lang={lang} />
          )}

          {/* Authenticated header */}
          {status === 'authenticated' && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 auto', minWidth: '0' }}>
                <h1 style={{ margin: 0, fontSize: 'clamp(20px, 5vw, 26px)', fontWeight: '800', wordBreak: 'break-word' }}>
                  {t(lang, 'greeting')(sessionUser?.name || 'there')}
                </h1>
                <p style={{ margin: '4px 0 0', opacity: 0.9, fontSize: 'clamp(12px, 3vw, 14px)' }}>
                  {t(lang, 'earnPointsToday')}
                </p>
                {proxyUserId && (() => {
                  const proxyMember = householdMembers.find(m => m.id === proxyUserId)
                  return proxyMember ? (
                    <div style={{
                      marginTop: '8px',
                      display: 'inline-flex', alignItems: 'center', gap: '6px',
                      background: 'rgba(245,158,11,0.3)',
                      border: '1px solid rgba(245,158,11,0.6)',
                      borderRadius: '10px',
                      padding: '4px 12px',
                      fontSize: 'clamp(11px, 2.5vw, 13px)',
                      fontWeight: '700'
                    }}>
                      👤 {t(lang, 'actingAsBanner')(proxyMember.name || t(lang, 'unnamed') as string)}
                    </div>
                  ) : null
                })()}
              </div>
              <NotificationBell />
            </div>
          )}
        </div>
      </div>

      {/* ─── Unauthenticated: Feature highlights ─── */}
      {status === 'unauthenticated' && (
        <GuestWelcome lang={lang} />
      )}

      {/* ─── Session loading spinner ─── */}
      {status === 'loading' && (
        <div style={{ textAlign: 'center', padding: '80px 0', color: '#666' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <div style={{ fontSize: '16px', fontWeight: '600' }}>{t(lang, 'loading')}</div>
        </div>
      )}

      {/* ─── Authenticated: No household state ─── */}
      {status === 'authenticated' && !householdId && (
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'clamp(20px, 5vw, 32px) clamp(16px, 4vw, 24px)' }}>
          <div style={{
            background: 'white', borderRadius: '20px',
            padding: 'clamp(40px, 10vw, 60px) clamp(16px, 4vw, 24px)',
            textAlign: 'center', border: '2px dashed #E5E7EB',
            boxShadow: '0 4px 16px rgba(0,0,0,0.08)'
          }}>
            <div style={{ fontSize: '64px', marginBottom: '16px' }}>🏡</div>
            <h2 style={{ margin: '0 0 8px', fontSize: 'clamp(18px, 4.5vw, 22px)', fontWeight: '800', color: '#1F2937' }}>
              {t(lang, 'noFamilyTitle')}
            </h2>
            <p style={{ margin: '0 0 24px', color: '#6B7280', fontSize: 'clamp(14px, 3.5vw, 16px)', lineHeight: '1.5' }}>
              {t(lang, 'noFamilyDesc')}
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <a href="/auth/register" style={{
                padding: '14px 28px',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white', borderRadius: '14px',
                fontSize: 'clamp(14px, 3.5vw, 16px)', fontWeight: '700',
                textDecoration: 'none', display: 'inline-block',
                boxShadow: '0 6px 20px rgba(102,126,234,0.35)'
              }}>
                {t(lang, 'createNewFamily')}
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ─── Authenticated: Stats Hero Card ─── */}
      {status === 'authenticated' && householdId && (() => {
        const allActivities = categories.flatMap(c => c.activities?.filter(a => a.isActive) || [])
        const totalAvailable = allActivities.length
        const progressPct = totalAvailable > 0 ? Math.round((completedToday / totalAvailable) * 100) : 0
        return (
          <TodayProgress
            completedToday={completedToday}
            totalAvailable={totalAvailable}
            lang={lang}
            progressPct={progressPct}
            categories={categories}
            totalPointsToday={totalPointsToday}
          />
        )
      })()}

      {status === 'authenticated' && householdId && isManager && <ApprovalsCard onHandled={loadData} />}

      {/* ─── Record-on-behalf selector (managers only) ─── */}
      {status === 'authenticated' && householdId && isManager && householdMembers.length > 1 && (
        <ActingAsPicker
          proxyUserId={proxyUserId}
          lang={lang}
          setProxyUserId={setProxyUserId}
          sessionUser={sessionUser}
          householdMembers={householdMembers}
          userId={userId}
        />
      )}

      {/* ─── Main Content: Category Overview OR Task List ─── */}
      {status === 'authenticated' && householdId && (
        <div style={{ maxWidth: '800px', margin: '0 auto', padding: '0 clamp(12px, 3vw, 20px)' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 'clamp(40px, 10vw, 60px) 0', color: '#666' }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
              <div style={{ fontSize: 'clamp(14px, 3.5vw, 16px)' }}>{t(lang, 'loadingActivities')}</div>
            </div>
          ) : categories.length === 0 ? (
            /* ── No categories ── */
            <div style={{ background: 'white', borderRadius: '20px', padding: 'clamp(40px, 10vw, 60px) clamp(16px, 4vw, 20px)', textAlign: 'center', border: '2px dashed #E5E7EB' }}>
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>📋</div>
              <h3 style={{ margin: '0 0 8px', fontSize: 'clamp(16px, 4vw, 20px)', fontWeight: '700' }}>{t(lang, 'noActivitiesYet')}</h3>
              <p style={{ margin: '0 0 20px', color: '#6B7280', fontSize: 'clamp(14px, 3.5vw, 16px)', lineHeight: '1.5' }}>
                {isManager ? t(lang, 'noActivitiesManager') : t(lang, 'noActivitiesMember')}
              </p>
              {isManager && (
                <button onClick={() => router.push('/admin')}
                  style={{ padding: '12px 24px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '12px', fontSize: '16px', fontWeight: '700', cursor: 'pointer' }}>
                  {t(lang, 'manageActivities')}
                </button>
              )}
            </div>
          ) : !selectedCategory ? (
            /* ══ CATEGORY OVERVIEW GRID ══ */
            <>
              <CategoryGrid
                categories={categories}
                events={events}
                setSelectedCategory={setSelectedCategory}
                lang={lang}
              />

              {/* Today's Wins Timeline (shown on overview) */}
              {events.length > 0 && (
                <div style={{ marginTop: 'clamp(20px, 5vw, 28px)', background: 'white', borderRadius: '18px', padding: 'clamp(14px, 3.5vw, 20px)', border: '2px solid #E5E7EB', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
                  <h3 style={{ margin: '0 0 clamp(10px, 2.5vw, 14px)', fontSize: 'clamp(15px, 4vw, 17px)', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {t(lang, 'todaysWins')}
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {events.slice(0, 6).map(event => (
                      <div key={event.id} style={{ display: 'flex', gap: '10px', padding: '10px 12px', background: '#F9FAFB', borderRadius: '10px', alignItems: 'center' }}>
                        <IconDisplay icon={event.activity?.icon} fallback="⭐" size={18} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: '700', fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{event.activity?.name || t(lang, 'activityCompleted')}</div>
                          <div style={{ fontSize: '11px', color: '#9CA3AF' }}>
                            {new Date(event.occurredAt).toLocaleTimeString(lang === 'he' ? 'he-IL' : 'en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })}
                          </div>
                        </div>
                        <div style={{ fontWeight: '800', color: '#10B981', fontSize: '14px', flexShrink: 0 }}>{event.pendingPoints != null ? `⏳ ${event.pendingPoints}` : `+${event.points}`} ⭐</div>
                        <button
                          onClick={() => revertEvent(event.id, event.activity?.name || t(lang, 'activityCompleted'), event.points)}
                          disabled={reverting === event.id}
                          style={{
                            padding: '5px 10px', background: reverting === event.id ? '#E5E7EB' : '#FEF3C7',
                            border: '1px solid #FCD34D', borderRadius: '8px',
                            fontSize: '11px', fontWeight: '700', cursor: 'pointer', color: '#92400E',
                            flexShrink: 0, opacity: reverting === event.id ? 0.5 : 1,
                            WebkitTapHighlightColor: 'transparent'
                          }}
                        >
                          {reverting === event.id ? '⏳' : t(lang, 'undoBtn')}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* ══ COMPACT TASK LIST VIEW ══ */
            <>
              {/* Category header + back */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <button
                  onClick={() => setSelectedCategory(null)}
                  style={{
                    background: 'white', border: '2px solid #E5E7EB',
                    borderRadius: '12px', padding: '8px 14px',
                    fontSize: '14px', fontWeight: '700', cursor: 'pointer',
                    color: '#374151', flexShrink: 0,
                    WebkitTapHighlightColor: 'transparent'
                  }}
                >
                  {t(lang, 'back')}
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
                  <div style={{
                    width: '36px', height: '36px', borderRadius: '10px', flexShrink: 0,
                    background: (selectedCategory.color || '#667eea') + '20',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px'
                  }}>
                    <IconDisplay icon={selectedCategory.icon} fallback="📌" size={20} />
                  </div>
                  <h2 style={{ margin: 0, fontSize: 'clamp(16px, 4vw, 19px)', fontWeight: '800', color: '#1F2937', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {selectedCategory.name}
                  </h2>
                </div>
              </div>

              {/* Category tabs (horizontal scroll, compact) */}
              <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', marginBottom: '14px', paddingBottom: '4px', scrollbarWidth: 'none' }}>
                {categories.map(cat => (
                  <button key={cat.id} onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: '6px 14px', minHeight: '44px', flexShrink: 0,
                      background: selectedCategory.id === cat.id ? (cat.color || '#667eea') : '#F3F4F6',
                      color: selectedCategory.id === cat.id ? 'white' : '#374151',
                      border: 'none', borderRadius: '20px',
                      fontSize: '12px', fontWeight: '700', cursor: 'pointer',
                      WebkitTapHighlightColor: 'transparent'
                    }}>
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* Task rows */}
              {todayActivities.length === 0 ? (
                <div style={{ background: 'white', borderRadius: '16px', padding: '40px 20px', textAlign: 'center', border: '2px dashed #E5E7EB' }}>
                  <div style={{ fontSize: '48px', marginBottom: '12px' }}>✅</div>
                  <h3 style={{ margin: '0 0 6px', fontWeight: '700' }}>{t(lang, 'allDoneHere')}</h3>
                  <p style={{ margin: 0, color: '#6B7280', fontSize: '14px' }}>{t(lang, 'noActiveActivities')}</p>
                </div>
              ) : (
                <ActivityList
                  todayActivities={todayActivities}
                  isActivityCompletedToday={isActivityCompletedToday}
                  completing={completing}
                  events={events}
                  reverting={reverting}
                  selectedCategory={selectedCategory}
                  setViewModal={setViewModal}
                  handleActivityTap={handleActivityTap}
                  lang={lang}
                  revertEvent={revertEvent}
                />
              )}
            </>
          )}
        </div>
      )}

      {/* ─── View Details Modal ─── */}
      {viewModal && (
        <ActivityDetailModal setViewModal={setViewModal} viewModal={viewModal} lang={lang} />
      )}

      {/* ─── Note / Photo Modal ─── */}
      {noteModal && (
        <CompleteActivityModal
          noteModal={noteModal}
          lang={lang}
          noteInput={noteInput}
          setNoteInput={setNoteInput}
          setPhotoInput={setPhotoInput}
          photoInput={photoInput}
          setNoteModal={setNoteModal}
          completeActivity={completeActivity}
        />
      )}

      {/* ─── What's New Modal ─── */}
      {showWhatsNew && (
        <WhatsNewModal onClose={() => {
          localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_VERSION)
          setShowWhatsNew(false)
        }} />
      )}

    </div>
  )
}
