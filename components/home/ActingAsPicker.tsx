'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { FamilyMember } from '@/components/home/shared'

type Props = {
  proxyUserId: string | null
  lang: Lang
  setProxyUserId: React.Dispatch<React.SetStateAction<string | null>>
  sessionUser: { id: string; name?: string | null } | undefined
  householdMembers: FamilyMember[]
  userId: string | undefined
}

export function ActingAsPicker({ proxyUserId, lang, setProxyUserId, sessionUser, householdMembers, userId }: Props) {
  return (
    <div style={{
      maxWidth: '800px', margin: '0 auto clamp(8px, 2vw, 12px)',
      padding: '0 clamp(12px, 3vw, 20px)'
    }}>
      <div style={{
        background: proxyUserId ? 'linear-gradient(135deg, #FFF7ED, #FFEDD5)' : 'white',
        border: proxyUserId ? '2px solid #F59E0B' : '2px solid #E5E7EB',
        borderRadius: '14px',
        padding: 'clamp(10px, 2.5vw, 14px) clamp(12px, 3vw, 16px)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
      }}>
        <div style={{ fontSize: 'clamp(11px, 2.5vw, 12px)', fontWeight: '700', color: '#6B7280', marginBottom: '8px' }}>
          👤 {t(lang, 'actingAs')}
        </div>
        <div style={{
          display: 'flex', gap: '8px', flexWrap: 'wrap'
        }}>
          {/* "Myself" button */}
          <button
            onClick={() => setProxyUserId(null)}
            style={{
              padding: '8px 16px',
              minHeight: '44px',
              background: !proxyUserId ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#F3F4F6',
              color: !proxyUserId ? 'white' : '#374151',
              border: 'none',
              borderRadius: '10px',
              fontSize: 'clamp(12px, 3vw, 14px)',
              fontWeight: '700',
              cursor: 'pointer',
              boxShadow: !proxyUserId ? '0 2px 8px rgba(102,126,234,0.35)' : 'none',
              WebkitTapHighlightColor: 'transparent'
            }}
          >
            {t(lang, 'actingAsSelf')} ({sessionUser?.name?.split(' ')[0] || 'Me'})
          </button>
          {/* Other members */}
          {householdMembers
            .filter(m => m.id !== userId)
            .map(member => (
              <button
                key={member.id}
                onClick={() => setProxyUserId(member.id)}
                style={{
                  padding: '8px 16px',
                  minHeight: '44px',
                  background: proxyUserId === member.id ? 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)' : '#F3F4F6',
                  color: proxyUserId === member.id ? 'white' : '#374151',
                  border: 'none',
                  borderRadius: '10px',
                  fontSize: 'clamp(12px, 3vw, 14px)',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: proxyUserId === member.id ? '0 2px 8px rgba(245,158,11,0.4)' : 'none',
                  WebkitTapHighlightColor: 'transparent'
                }}
              >
                {member.name || t(lang, 'unnamed')}
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}
