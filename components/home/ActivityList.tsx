'use client'
import React from 'react'
import IconDisplay from '@/components/IconDisplay'
import { frequencyLabel, t, type Lang } from '@/lib/i18n'
import { Category, Activity, EventItem } from '@/components/home/shared'

type Props = {
  todayActivities: Activity[]
  isActivityCompletedToday: (activityId: string) => boolean
  completing: string | null
  events: EventItem[]
  reverting: string | null
  selectedCategory: Category
  setViewModal: React.Dispatch<React.SetStateAction<{ activity: Activity; note?: string; photo?: string; } | null>>
  handleActivityTap: (activity: Activity) => void
  lang: Lang
  revertEvent: (eventId: string, activityName: string, points: number) => Promise<void>
}

export function ActivityList({ todayActivities, isActivityCompletedToday, completing, events, reverting, selectedCategory, setViewModal, handleActivityTap, lang, revertEvent }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {todayActivities.map(activity => {
        const isCompleted = isActivityCompletedToday(activity.id)
        const isProcessing = completing === activity.id
        const completionEvent = events.find(e => e.activityId === activity.id)
        const isRevertingThis = completionEvent ? reverting === completionEvent.id : false
        const parsedMeta = completionEvent?.metadata ? (() => { try { return JSON.parse(completionEvent.metadata!) } catch { return null } })() : null
        const hasViewableContent = isCompleted && completionEvent && (parsedMeta?.note || parsedMeta?.photo)
        const catColor = selectedCategory.color || '#667eea'

        return (
          <div key={activity.id}
            style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              background: isCompleted ? '#F0FDF4' : 'white',
              border: `1px solid ${isCompleted ? '#BBF7D0' : '#E5E7EB'}`,
              borderRadius: '14px', padding: '12px 14px',
              cursor: (!isCompleted || hasViewableContent) ? 'pointer' : 'default',
              opacity: isProcessing || isRevertingThis ? 0.6 : 1,
              transition: 'background 0.15s',
              WebkitTapHighlightColor: 'transparent',
              boxShadow: '0 1px 4px rgba(0,0,0,0.05)'
            }}
            onClick={() => {
              if (isProcessing) return
              if (hasViewableContent) setViewModal({ activity, note: parsedMeta?.note, photo: parsedMeta?.photo })
              else if (!isCompleted) handleActivityTap(activity)
            }}
          >
            {/* Icon */}
            <div style={{
              width: '40px', height: '40px', borderRadius: '12px', flexShrink: 0,
              background: isCompleted ? '#D1FAE5' : catColor + '18',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px'
            }}>
              <IconDisplay icon={activity.icon} fallback="✓" size={24} />
            </div>

            {/* Name + meta */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: '700', fontSize: 'clamp(14px, 3.5vw, 15px)', color: isCompleted ? '#065F46' : '#1F2937', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activity.name}
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '2px', flexWrap: 'wrap' }}>
                {!isCompleted && activity.requiresNote && (
                  <span style={{ fontSize: '10px', background: '#EFF6FF', color: '#1D4ED8', padding: '1px 6px', borderRadius: '8px', fontWeight: '700' }}>📝</span>
                )}
                {!isCompleted && activity.requiresPhoto && (
                  <span style={{ fontSize: '10px', background: '#FFF7ED', color: '#C2410C', padding: '1px 6px', borderRadius: '8px', fontWeight: '700' }}>📷</span>
                )}
                {hasViewableContent && (
                  <span style={{ fontSize: '10px', background: '#D1FAE5', color: '#059669', padding: '1px 6px', borderRadius: '8px', fontWeight: '700' }}>
                    {parsedMeta?.photo ? '📷' : ''}{parsedMeta?.note ? ' 📝' : ''} {t(lang, 'viewDetails')}
                  </span>
                )}
                {completionEvent?.pendingPoints != null && (
                  <span style={{ fontSize: '10px', background: '#FEF3C7', color: '#92400E', padding: '1px 6px', borderRadius: '8px', fontWeight: '700' }}>
                    ⏳ {t(lang, 'waitingApproval')}
                  </span>
                )}
                <span style={{ fontSize: '11px', color: '#9CA3AF' }}>{frequencyLabel(lang, activity.frequency)}</span>
              </div>
            </div>

            {/* Points + action */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              <span style={{ fontWeight: '800', color: isCompleted ? '#10B981' : catColor, fontSize: 'clamp(13px, 3.5vw, 15px)', whiteSpace: 'nowrap' }}>
                +{activity.defaultPoints}⭐
              </span>
              {isProcessing ? (
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#EEF2FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>⏳</div>
              ) : isCompleted ? (
                <div style={{ display: 'flex', gap: '4px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#10B981', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', color: 'white', fontWeight: '800' }}>✓</div>
                  {completionEvent && (
                    <button
                      onClick={e => { e.stopPropagation(); revertEvent(completionEvent.id, activity.name, completionEvent.points) }}
                      disabled={isRevertingThis}
                      style={{
                        width: '32px', height: '32px', borderRadius: '50%',
                        background: '#FEF3C7', border: '1px solid #FCD34D',
                        cursor: 'pointer', fontSize: '14px',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        opacity: isRevertingThis ? 0.5 : 1,
                        WebkitTapHighlightColor: 'transparent'
                      }}
                    >
                      {isRevertingThis ? '⏳' : '↩'}
                    </button>
                  )}
                </div>
              ) : (
                <div style={{
                  width: '32px', height: '32px', borderRadius: '50%',
                  border: `2px solid ${catColor}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '18px', color: catColor, fontWeight: '800'
                }}>+</div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
