'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { User } from '@/components/users/shared'

type Props = {
  lang: Lang
  resetTarget: User
  resetPassword: string
  setResetPassword: React.Dispatch<React.SetStateAction<string>>
  resetUserPassword: () => Promise<void>
  resetLoading: boolean
  setResetTarget: React.Dispatch<React.SetStateAction<User | null>>
}

export function ResetPasswordModal({ lang, resetTarget, resetPassword, setResetPassword, resetUserPassword, resetLoading, setResetTarget }: Props) {
  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.5)', display: 'flex',
      alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }}>
      <div style={{
        background: 'white', borderRadius: '16px',
        padding: 'clamp(16px, 4vw, 32px)', maxWidth: '440px',
        width: '90%', margin: '16px'
      }}>
        <div style={{ fontSize: '48px', textAlign: 'center', marginBottom: '8px' }}>🔑</div>
        <h2 style={{ margin: '0 0 4px', fontSize: 'clamp(18px, 4.5vw, 22px)', fontWeight: '700', textAlign: 'center' }}>
          {t(lang, 'resetPassword')}
        </h2>
        <p style={{ color: '#6B7280', fontSize: '14px', textAlign: 'center', margin: '0 0 24px' }}>
          {resetTarget.name || resetTarget.email}
        </p>

        <div>
          <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
            {t(lang, 'newPassword')}
          </label>
          <input
            type="text"
            value={resetPassword}
            onChange={e => setResetPassword(e.target.value)}
            placeholder={t(lang, 'newPasswordPlaceholder') as string}
            style={{
              width: '100%', padding: '12px', border: '2px solid #E5E7EB',
              borderRadius: '8px', fontSize: '16px', boxSizing: 'border-box'
            }}
          />
          <p style={{ fontSize: '12px', color: '#9CA3AF', margin: '6px 0 0' }}>
            {t(lang, 'adminResetNote')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
          <button
            onClick={resetUserPassword}
            disabled={resetLoading || resetPassword.length < 6}
            style={{
              flex: 1, padding: '14px',
              background: resetLoading || resetPassword.length < 6 ? '#9CA3AF' : '#667eea',
              color: 'white', border: 'none', borderRadius: '8px',
              fontSize: '15px', fontWeight: '700',
              cursor: resetLoading || resetPassword.length < 6 ? 'not-allowed' : 'pointer'
            }}
          >
            {resetLoading ? '...' : t(lang, 'resetPassword')}
          </button>
          <button
            onClick={() => { setResetTarget(null); setResetPassword('') }}
            style={{
              flex: 1, padding: '14px', background: '#F3F4F6',
              color: '#374151', border: 'none', borderRadius: '8px',
              fontSize: '15px', fontWeight: '700', cursor: 'pointer'
            }}
          >
            {t(lang, 'cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
