'use client'

import type { PendingUser } from './shared'

type Props = {
  user: PendingUser
  formatDate: (iso: string) => string
  familyNames: Record<string, string>
  setFamilyNames: React.Dispatch<React.SetStateAction<Record<string, string>>>
  handleApprove: (user: PendingUser) => Promise<void>
  approvingId: string | null
}

export function PendingCard({ user, formatDate, familyNames, setFamilyNames, handleApprove, approvingId }: Props) {
  return (
    <div style={{
      background: 'white', borderRadius: '18px',
      padding: '20px', boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
      border: '2px solid #fef3c7',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, #f59e0b, #d97706)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '800', fontSize: '15px', flexShrink: 0 }}>
              {(user.name || user.email)[0].toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight: '800', fontSize: '15px', color: '#1f2937' }}>{user.name || '—'}</div>
              <div style={{ fontSize: '12px', color: '#6b7280' }}>{user.email}</div>
            </div>
            <span style={{ background: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '700' }}>
              ממתין
            </span>
          </div>
          <div style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '12px' }}>
            נרשם: {formatDate(user.createdAt)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '13px', color: '#374151', fontWeight: '600', flexShrink: 0 }}>שם המשפחה:</label>
            <input
              type="text"
              placeholder={`משפחת ${user.name || user.email}`}
              value={familyNames[user.id] || ''}
              onChange={e => setFamilyNames(prev => ({ ...prev, [user.id]: e.target.value }))}
              style={{
                flex: '1 1 160px', padding: '8px 12px', border: '2px solid #e5e7eb',
                borderRadius: '10px', fontSize: '13px', fontFamily: 'system-ui',
                outline: 'none', minWidth: '120px',
              }}
            />
          </div>
        </div>

        <button
          onClick={() => handleApprove(user)}
          disabled={approvingId === user.id}
          style={{
            padding: '12px 20px',
            background: approvingId === user.id
              ? '#d1fae5'
              : 'linear-gradient(135deg, #43e97b, #38f9d7)',
            color: approvingId === user.id ? '#059669' : 'white',
            border: 'none', borderRadius: '12px',
            fontSize: '14px', fontWeight: '800', cursor: approvingId === user.id ? 'not-allowed' : 'pointer',
            flexShrink: 0, whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(67,233,123,0.3)',
          }}
        >
          {approvingId === user.id ? '⏳ מאשר...' : '✅ אשר רישום'}
        </button>
      </div>
    </div>
  )
}
