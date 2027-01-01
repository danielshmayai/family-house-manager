'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { FamilyMember } from '@/components/tasks/shared'

type Props = {
  lang: Lang
  setSelectedMemberId: React.Dispatch<React.SetStateAction<string | null>>
  selectedMemberId: string | null
  sessionUser: { id: string; name?: string | null } | undefined
  members: FamilyMember[]
  userId: string | undefined
  viewedName: string
}

export function MemberPicker({ lang, setSelectedMemberId, selectedMemberId, sessionUser, members, userId, viewedName }: Props) {
  return (
    <div style={{
      background: 'white', borderRadius: '16px', padding: '14px 16px',
      border: '2px solid #E5E7EB', marginBottom: '20px',
      boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
    }}>
      <div style={{ fontSize: '12px', fontWeight: '700', color: '#6B7280', marginBottom: '10px' }}>
        👤 {t(lang, 'taskAssignToLabel')}
      </div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button onClick={() => setSelectedMemberId(null)} style={{
          padding: '7px 14px',
          background: !selectedMemberId ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#F3F4F6',
          color: !selectedMemberId ? 'white' : '#374151',
          border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '700',
          cursor: 'pointer', WebkitTapHighlightColor: 'transparent'
        }}>
          {sessionUser?.name?.split(' ')[0] || t(lang, 'taskAssignSelf')}
        </button>
        {members.filter(m => m.id !== userId).map(m => (
          <button key={m.id} onClick={() => setSelectedMemberId(m.id)} style={{
            padding: '7px 14px',
            background: selectedMemberId === m.id ? 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)' : '#F3F4F6',
            color: selectedMemberId === m.id ? 'white' : '#374151',
            border: 'none', borderRadius: '10px', fontSize: '13px', fontWeight: '700',
            cursor: 'pointer', WebkitTapHighlightColor: 'transparent'
          }}>
            {m.name || t(lang, 'unnamed')}
          </button>
        ))}
      </div>
      {selectedMemberId && (
        <div style={{ marginTop: '10px', fontSize: '12px', color: '#9CA3AF', fontWeight: '600' }}>
          {t(lang, 'viewingTasksFor')(viewedName)}
        </div>
      )}
    </div>
  )
}
