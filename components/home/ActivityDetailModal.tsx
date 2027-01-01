'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { Activity } from '@/components/home/shared'

type Props = {
  setViewModal: React.Dispatch<React.SetStateAction<{ activity: Activity; note?: string; photo?: string; } | null>>
  viewModal: { activity: Activity; note?: string; photo?: string; }
  lang: Lang
}

export function ActivityDetailModal({ setViewModal, viewModal, lang }: Props) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 200, padding: '20px'
    }} onClick={() => setViewModal(null)}>
      <div style={{
        background: 'white', borderRadius: '16px',
        padding: '24px', width: '100%', maxWidth: '420px',
        boxShadow: '0 8px 32px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto'
      }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '28px' }}>{viewModal.activity.icon || '✓'}</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '800', color: '#065F46' }}>{viewModal.activity.name}</h3>
              <div style={{ fontSize: '12px', color: '#10B981', fontWeight: '700', marginTop: '2px' }}>
                ✅ {t(lang, 'completionDetails')}
              </div>
            </div>
          </div>
          <button onClick={() => setViewModal(null)} style={{
            background: '#F3F4F6', border: 'none', borderRadius: '50%',
            width: '32px', height: '32px', cursor: 'pointer',
            fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#6B7280', flexShrink: 0
          }}>✕</button>
        </div>

        {viewModal.photo && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '12px', fontWeight: '700', color: '#374151', marginBottom: '8px' }}>
              📷 {t(lang, 'photoLabel2')}
            </div>
            <img src={viewModal.photo} alt="completion photo" style={{
              width: '100%', borderRadius: '12px', border: '2px solid #D1FAE5',
              maxHeight: '300px', objectFit: 'cover', display: 'block'
            }} />
          </div>
        )}

        {viewModal.note && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '12px', fontWeight: '700', color: '#374151', marginBottom: '8px' }}>
              📝 {t(lang, 'noteLabel')}
            </div>
            <div style={{
              background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: '10px',
              padding: '12px', fontSize: '14px', color: '#374151', lineHeight: '1.6',
              whiteSpace: 'pre-wrap', wordBreak: 'break-word'
            }}>
              {viewModal.note}
            </div>
          </div>
        )}

        <button onClick={() => setViewModal(null)} style={{
          width: '100%', padding: '12px',
          background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
          border: 'none', borderRadius: '12px', fontSize: '15px',
          fontWeight: '700', cursor: 'pointer', color: 'white'
        }}>
          {t(lang, 'close')}
        </button>
      </div>
    </div>
  )
}
