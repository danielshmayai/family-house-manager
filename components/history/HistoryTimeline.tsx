'use client'
import React from 'react'
import IconDisplay from '@/components/IconDisplay'
import { EventItem, formatTime } from '@/components/history/shared'

type Props = {
  grouped: { date: string; label: string; events: EventItem[]; }[]
  expandedDay: string | null
  setExpandedDay: React.Dispatch<React.SetStateAction<string | null>>
  isHe: boolean
  setDetailModal: React.Dispatch<React.SetStateAction<EventItem | null>>
  canCancelEvent: (ev: EventItem) => boolean
  cancelEvent: (ev: EventItem, e?: React.MouseEvent) => Promise<void>
  reverting: string | null
}

export function HistoryTimeline({ grouped, expandedDay, setExpandedDay, isHe, setDetailModal, canCancelEvent, cancelEvent, reverting }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {grouped.map(group => {
        const isExpanded = expandedDay === group.date || grouped.length <= 3
        const dayPoints = group.events.reduce((s, e) => s + e.points, 0)
        return (
          <div key={group.date} style={{
            background: 'white', borderRadius: '16px',
            border: '2px solid #E5E7EB', overflow: 'hidden',
          }}>
            {/* Day header */}
            <button onClick={() => setExpandedDay(isExpanded && grouped.length > 3 ? null : group.date)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', gap: '10px',
                padding: 'clamp(12px, 3vw, 16px)', background: 'none',
                border: 'none', cursor: 'pointer', textAlign: isHe ? 'right' : 'left',
                WebkitTapHighlightColor: 'transparent',
              }}>
              <div>
                <div style={{ fontSize: 'clamp(14px, 3.5vw, 16px)', fontWeight: '800', color: '#1F2937' }}>
                  📅 {group.label}
                </div>
                <div style={{ fontSize: '12px', color: '#9CA3AF', marginTop: '2px' }}>
                  {group.events.length} {isHe ? 'פעילויות' : 'activities'} · {dayPoints} {isHe ? 'נק׳' : 'pts'}
                </div>
              </div>
              <span style={{ fontSize: '18px', color: '#9CA3AF', transition: 'transform 0.2s', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                ▼
              </span>
            </button>

            {/* Events list */}
            {isExpanded && (
              <div style={{ borderTop: '1px solid #F3F4F6' }}>
                {group.events.map((ev, i) => (
                  <div key={ev.id}
                    onClick={() => setDetailModal(ev)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '12px',
                      padding: '12px clamp(12px, 3vw, 16px)',
                      borderBottom: i < group.events.length - 1 ? '1px solid #F9FAFB' : 'none',
                      cursor: 'pointer',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#F9FAFB')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  >
                    {/* Icon */}
                    <div style={{
                      width: '40px', height: '40px', borderRadius: '12px',
                      background: ev.activity?.category?.color
                        ? `${ev.activity.category.color}20`
                        : '#EDE9FE',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '20px', flexShrink: 0,
                    }}>
                      {ev.activity?.icon ? (
                        <IconDisplay icon={ev.activity.icon} size={22} />
                      ) : '✅'}
                    </div>

                    {/* Details */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 'clamp(13px, 3.5vw, 15px)', fontWeight: '700',
                        color: '#1F2937', whiteSpace: 'nowrap',
                        overflow: 'hidden', textOverflow: 'ellipsis',
                      }}>
                        {ev.activity?.name || ev.eventType}
                      </div>
                      <div style={{ fontSize: '11px', color: '#9CA3AF', marginTop: '1px' }}>
                        {ev.recordedBy.name || ev.recordedBy.email} · {formatTime(ev.occurredAt)}
                        {ev.activity?.category && (
                          <> · <IconDisplay icon={ev.activity.category.icon || '📁'} size={13} style={{ verticalAlign: 'middle' }} /> {ev.activity.category.name}</>
                        )}
                      </div>
                    </div>

                    {/* Points */}
                    <div style={{
                      fontSize: 'clamp(13px, 3vw, 15px)', fontWeight: '800',
                      color: '#667eea', flexShrink: 0,
                    }}>
                      {ev.pendingPoints != null ? `⏳ ${ev.pendingPoints}` : `+${ev.points}`}
                    </div>

                    {/* Metadata indicator */}
                    {ev.metadata && (() => {
                      try {
                        const m = JSON.parse(ev.metadata)
                        return (m.note || m.photo) ? (
                          <span style={{ fontSize: '14px', flexShrink: 0 }}>
                            {m.photo ? '📷' : '📝'}
                          </span>
                        ) : null
                      } catch { return null }
                    })()}

                    {/* Cancel button */}
                    {canCancelEvent(ev) && (
                      <button
                        onClick={e => cancelEvent(ev, e)}
                        disabled={reverting === ev.id}
                        title={isHe ? 'בטל פעילות' : 'Cancel activity'}
                        style={{
                          flexShrink: 0, background: 'none', border: '1px solid #FCA5A5',
                          borderRadius: '8px', color: '#EF4444', fontSize: '11px',
                          fontWeight: '700', padding: '3px 8px', cursor: reverting === ev.id ? 'not-allowed' : 'pointer',
                          opacity: reverting === ev.id ? 0.5 : 1,
                          WebkitTapHighlightColor: 'transparent',
                        }}
                      >
                        {reverting === ev.id ? '⏳' : (isHe ? 'ביטול' : 'Undo')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
