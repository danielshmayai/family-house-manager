'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { PerUser, ViewTab } from '@/components/history/shared'

type Props = {
  perUser: PerUser[]
  setFilterUser: React.Dispatch<React.SetStateAction<string>>
  setViewTab: React.Dispatch<React.SetStateAction<ViewTab>>
  sessionUser: { id: string; name?: string | null } | undefined
  lang: Lang
  isHe: boolean
}

export function HistoryStats({ perUser, setFilterUser, setViewTab, sessionUser, lang, isHe }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {perUser.map((pu, i) => (
        <div key={pu.userId}
          onClick={() => { setFilterUser(pu.userId); setViewTab('timeline') }}
          style={{
            background: 'white', borderRadius: '16px',
            border: '2px solid #E5E7EB', padding: 'clamp(14px, 3vw, 18px)',
            display: 'flex', alignItems: 'center', gap: '14px',
            cursor: 'pointer', transition: 'all 0.2s',
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.08)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
        >
          {/* Rank */}
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: i === 0 ? 'linear-gradient(135deg, #F59E0B, #D97706)'
              : i === 1 ? 'linear-gradient(135deg, #9CA3AF, #6B7280)'
              : i === 2 ? 'linear-gradient(135deg, #D97706, #92400E)'
              : '#F3F4F6',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '14px', fontWeight: '900', color: i < 3 ? 'white' : '#6B7280',
            flexShrink: 0,
          }}>
            {i + 1}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 'clamp(14px, 3.5vw, 16px)', fontWeight: '800', color: '#1F2937' }}>
              {pu.user?.name || pu.user?.email || '?'}
              {sessionUser?.id === pu.userId && (
                <span style={{
                  marginInlineStart: '8px', fontSize: '10px',
                  background: '#EDE9FE', color: '#7C3AED', padding: '2px 8px',
                  borderRadius: '6px', fontWeight: '700',
                }}>
                  {t(lang, 'youBadge')}
                </span>
              )}
            </div>
            <div style={{ fontSize: '12px', color: '#9CA3AF', marginTop: '2px' }}>
              {pu.count} {isHe ? 'פעילויות' : 'activities'}
            </div>
          </div>

          <div style={{ textAlign: isHe ? 'left' : 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 'clamp(16px, 4vw, 20px)', fontWeight: '900', color: '#667eea' }}>
              {pu.totalPoints}
            </div>
            <div style={{ fontSize: '10px', color: '#9CA3AF', fontWeight: '600' }}>
              {isHe ? 'נק׳' : 'pts'}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
