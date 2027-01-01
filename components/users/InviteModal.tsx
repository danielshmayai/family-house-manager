'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'

type Props = {
  lang: Lang
  inviteCode: string
  inviteEmail: string
  setInviteEmail: React.Dispatch<React.SetStateAction<string>>
  generateInvite: () => Promise<void>
  inviteLoading: boolean
  setShowInviteModal: React.Dispatch<React.SetStateAction<boolean>>
  alertDialog: (opts: { title: string; message?: string; okLabel?: string; }) => Promise<void>
  setInviteCode: React.Dispatch<React.SetStateAction<string>>
}

export function InviteModal({ lang, inviteCode, inviteEmail, setInviteEmail, generateInvite, inviteLoading, setShowInviteModal, alertDialog, setInviteCode }: Props) {
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0,0,0,0.5)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        background: 'white',
        borderRadius: '16px',
        padding: 'clamp(16px, 4vw, 32px)',
        maxWidth: '500px',
        width: '90%',
        margin: '16px'
      }}>
        <h2 style={{ margin: '0 0 clamp(16px, 4vw, 24px)', fontSize: 'clamp(18px, 4.5vw, 24px)', fontWeight: '700' }}>
          {t(lang, 'inviteNewMember')}
        </h2>

        {!inviteCode ? (
          <>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
                {t(lang, 'emailOptional')}
              </label>
              <input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                style={{
                  width: '100%',
                  padding: '12px',
                  border: '2px solid #E5E7EB',
                  borderRadius: '8px',
                  fontSize: '16px'
                }}
                placeholder="member@example.com"
              />
              <p style={{ fontSize: '12px', color: '#666', margin: '8px 0 0' }}>
                {t(lang, 'emailOptionalNote')}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
              <button
                onClick={generateInvite}
                disabled={inviteLoading}
                style={{
                  flex: 1,
                  padding: '14px',
                  background: inviteLoading ? '#9CA3AF' : '#667eea',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: '600',
                  cursor: inviteLoading ? 'not-allowed' : 'pointer',
                  minHeight: '48px'
                }}
              >
                {inviteLoading ? t(lang, 'generating') : t(lang, 'generateInviteCode')}
              </button>
              <button
                onClick={() => {
                  setShowInviteModal(false)
                  setInviteEmail('')
                }}
                style={{
                  flex: 1,
                  padding: '14px',
                  background: '#F3F4F6',
                  color: '#374151',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: '600',
                  cursor: 'pointer',
                  minHeight: '48px'
                }}
              >
                {t(lang, 'cancel')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{
              background: '#F0FDF4',
              border: '2px solid #10B981',
              borderRadius: '12px',
              padding: '20px',
              marginBottom: '16px'
            }}>
              <div style={{ fontSize: '14px', color: '#059669', marginBottom: '12px', fontWeight: '600' }}>
                {t(lang, 'inviteCodeGenerated')}
              </div>
              <div style={{
                background: 'white',
                padding: '12px',
                borderRadius: '8px',
                fontSize: '20px',
                fontWeight: '700',
                textAlign: 'center',
                color: '#667eea',
                fontFamily: 'monospace',
                letterSpacing: '2px'
              }}>
                {inviteCode}
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(inviteCode)
                  alertDialog({ title: t(lang, 'codeCopied') })
                }}
                style={{
                  width: '100%',
                  marginTop: '12px',
                  padding: '10px',
                  background: '#667eea',
                  color: 'white',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: '600',
                  cursor: 'pointer'
                }}
              >
                {t(lang, 'copyCode')}
              </button>
            </div>

            <p style={{ fontSize: '14px', color: '#666', marginBottom: '20px' }}>
              {t(lang, 'shareCode')}
            </p>

            <button
              onClick={() => {
                setShowInviteModal(false)
                setInviteCode('')
                setInviteEmail('')
              }}
              style={{
                width: '100%',
                padding: '14px',
                background: '#F3F4F6',
                color: '#374151',
                border: 'none',
                borderRadius: '8px',
                fontSize: '16px',
                fontWeight: '600',
                cursor: 'pointer'
              }}
            >
              {t(lang, 'close')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
