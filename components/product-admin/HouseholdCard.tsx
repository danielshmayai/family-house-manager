'use client'
import React from 'react'
import type { Household, HouseholdMember } from './shared'

type Props = {
  hh: Household
  admin: HouseholdMember | undefined
  formatDate: (iso: string) => string
  setExpandedHousehold: React.Dispatch<React.SetStateAction<string | null>>
  isExpanded: boolean
  handleDelete: (household: Household) => Promise<void>
  deletingId: string | null
}

export function HouseholdCard({ hh, admin, formatDate, setExpandedHousehold, isExpanded, handleDelete, deletingId }: Props) {
  return (
    <div style={{
      background: 'white', borderRadius: '18px',
      overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
      border: '2px solid #f3f4f6',
    }}>
      {/* Card header */}
      <div style={{ padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #667eea, #764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '800', fontSize: '16px', flexShrink: 0 }}>
              🏡
            </div>
            <div>
              <div style={{ fontWeight: '800', fontSize: '16px', color: '#1f2937' }}>{hh.name}</div>
              {admin && (
                <div style={{ fontSize: '12px', color: '#6b7280' }}>
                  מנהל: {admin.name || admin.email}
                </div>
              )}
            </div>
            <span style={{ background: '#d1fae5', color: '#065f46', padding: '2px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '700' }}>
              פעיל
            </span>
          </div>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12px', color: '#9ca3af' }}>
            <span>נוצר: {formatDate(hh.createdAt)}</span>
            <button
              onClick={() => setExpandedHousehold(isExpanded ? null : hh.id)}
              style={{ background: 'none', border: 'none', color: '#667eea', cursor: 'pointer', fontSize: '12px', fontWeight: '700', padding: 0 }}
            >
              {hh.members.length} חברים {isExpanded ? '▲' : '▼'}
            </button>
          </div>
        </div>

        <button
          onClick={() => handleDelete(hh)}
          disabled={deletingId === hh.id}
          style={{
            padding: '12px 20px',
            background: deletingId === hh.id ? '#fee2e2' : 'linear-gradient(135deg, #ef4444, #dc2626)',
            color: deletingId === hh.id ? '#991b1b' : 'white',
            border: 'none', borderRadius: '12px',
            fontSize: '14px', fontWeight: '800', cursor: deletingId === hh.id ? 'not-allowed' : 'pointer',
            flexShrink: 0, whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(239,68,68,0.25)',
          }}
        >
          {deletingId === hh.id ? '⏳ מוחק...' : '🗑️ מחק משפחה'}
        </button>
      </div>

      {/* Expanded members list */}
      {isExpanded && (
        <div style={{ borderTop: '1px solid #f3f4f6', padding: '16px 20px', background: '#fafafa' }}>
          <div style={{ fontSize: '12px', fontWeight: '700', color: '#6b7280', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            חברי המשפחה
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {hh.members.map(member => (
              <div key={member.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', background: 'white', borderRadius: '10px', border: '1px solid #e5e7eb' }}>
                <div style={{
                  width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                  background: member.role === 'ADMIN'
                    ? 'linear-gradient(135deg, #f59e0b, #d97706)'
                    : member.role === 'MANAGER'
                      ? 'linear-gradient(135deg, #8b5cf6, #7c3aed)'
                      : 'linear-gradient(135deg, #6b7280, #4b5563)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'white', fontSize: '11px', fontWeight: '800',
                }}>
                  {(member.name || member.email)[0].toUpperCase()}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#1f2937' }}>{member.name || member.email}</div>
                  <div style={{ fontSize: '11px', color: '#9ca3af' }}>{member.email}</div>
                </div>
                <span style={{
                  fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '8px',
                  background: member.role === 'ADMIN' ? '#fef3c7' : member.role === 'MANAGER' ? '#ede9fe' : '#f3f4f6',
                  color: member.role === 'ADMIN' ? '#92400e' : member.role === 'MANAGER' ? '#5b21b6' : '#374151',
                }}>
                  {member.role === 'ADMIN' ? '👑 מנהל' : member.role === 'MANAGER' ? '⭐ מנהל' : '👤 חבר'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
