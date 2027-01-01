'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import IconDisplay from '@/components/IconDisplay'
import { EventItem, formatTime, formatDate } from '@/components/history/shared'
import { InfoPill } from '@/components/history/InfoPill'

type Props = {
  setDetailModal: React.Dispatch<React.SetStateAction<EventItem | null>>
  detailModal: EventItem
  isHe: boolean
  lang: Lang
  canCancelEvent: (ev: EventItem) => boolean
  cancelEvent: (ev: EventItem, e?: React.MouseEvent) => Promise<void>
  reverting: string | null
}

export function EventDetailModal({ setDetailModal, detailModal, isHe, lang, canCancelEvent, cancelEvent, reverting }: Props) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 200, padding: '20px',
    }} onClick={() => setDetailModal(null)}>
      <div style={{
        background: 'white', borderRadius: '16px',
        padding: '24px', width: '100%', maxWidth: '420px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto',
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {detailModal.activity?.icon && (
              <IconDisplay icon={detailModal.activity.icon} size={32} />
            )}
            <div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#1F2937' }}>
                {detailModal.activity?.name || detailModal.eventType}
              </div>
              <div style={{ fontSize: '12px', color: '#9CA3AF' }}>
                {detailModal.activity?.category?.icon} {detailModal.activity?.category?.name}
              </div>
            </div>
          </div>
          <button onClick={() => setDetailModal(null)} style={{
            background: '#F3F4F6', border: 'none', borderRadius: '8px',
            width: '32px', height: '32px', cursor: 'pointer', fontSize: '16px',
          }}>✕</button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <InfoPill icon="👤" label={isHe ? 'בוצע ע״י' : 'Done by'} value={detailModal.recordedBy.name || detailModal.recordedBy.email} />
            <InfoPill icon="📅" label={isHe ? 'תאריך' : 'Date'} value={formatDate(detailModal.occurredAt, lang)} />
            <InfoPill icon="🕐" label={isHe ? 'שעה' : 'Time'} value={formatTime(detailModal.occurredAt)} />
            <InfoPill icon="⭐" label={isHe ? 'נקודות' : 'Points'} value={detailModal.pendingPoints != null ? `⏳ ${detailModal.pendingPoints}` : `+${detailModal.points}`} />
          </div>

          {detailModal.metadata && (() => {
            try {
              const m = JSON.parse(detailModal.metadata)
              return (
                <>
                  {m.note && (
                    <div style={{ background: '#F9FAFB', borderRadius: '12px', padding: '14px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#6B7280', marginBottom: '4px' }}>
                        📝 {t(lang, 'noteLabel')}
                      </div>
                      <div style={{ fontSize: '14px', color: '#1F2937' }}>{m.note}</div>
                    </div>
                  )}
                  {m.photo && (
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#6B7280', marginBottom: '6px' }}>
                        📷 {t(lang, 'photoLabel2')}
                      </div>
                      <img src={m.photo} alt="" style={{
                        width: '100%', borderRadius: '12px', maxHeight: '300px',
                        objectFit: 'cover',
                      }} />
                    </div>
                  )}
                </>
              )
            } catch { return null }
          })()}

          {canCancelEvent(detailModal) && (
            <button
              onClick={() => cancelEvent(detailModal)}
              disabled={reverting === detailModal.id}
              style={{
                width: '100%', padding: '12px',
                background: reverting === detailModal.id ? '#F3F4F6' : '#FEF2F2',
                border: '2px solid #FCA5A5', borderRadius: '12px',
                color: '#EF4444', fontSize: '14px', fontWeight: '700',
                cursor: reverting === detailModal.id ? 'not-allowed' : 'pointer',
                opacity: reverting === detailModal.id ? 0.6 : 1,
                marginTop: '4px',
              }}
            >
              {reverting === detailModal.id ? '⏳' : (isHe ? 'ביטול פעילות' : 'Undo Activity')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
