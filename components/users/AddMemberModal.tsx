'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'

type Props = {
  lang: Lang
  setupLink: string
  addName: string
  setAddName: React.Dispatch<React.SetStateAction<string>>
  addEmail: string
  setAddEmail: React.Dispatch<React.SetStateAction<string>>
  addRole: string
  setAddRole: React.Dispatch<React.SetStateAction<string>>
  addError: string
  addMemberManually: () => Promise<void>
  addLoading: boolean
  closeAddMember: () => void
  alertDialog: (opts: { title: string; message?: string; okLabel?: string; }) => Promise<void>
}

export function AddMemberModal({ lang, setupLink, addName, setAddName, addEmail, setAddEmail, addRole, setAddRole, addError, addMemberManually, addLoading, closeAddMember, alertDialog }: Props) {
  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.5)', display: 'flex',
      alignItems: 'center', justifyContent: 'center', zIndex: 1000
    }}>
      <div style={{
        background: 'white', borderRadius: '16px',
        padding: 'clamp(16px, 4vw, 32px)', maxWidth: '500px',
        width: '90%', margin: '16px'
      }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 'clamp(18px, 4.5vw, 24px)', fontWeight: '700' }}>
          {t(lang, 'addMemberTitle')}
        </h2>
        <p style={{ color: '#6B7280', fontSize: '14px', margin: '0 0 24px' }}>
          {t(lang, 'addMemberDesc')}
        </p>

        {!setupLink ? (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
                  {t(lang, 'memberNameLabel')}
                </label>
                <input
                  type="text"
                  value={addName}
                  onChange={e => setAddName(e.target.value)}
                  style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '8px', fontSize: '16px', boxSizing: 'border-box' }}
                  placeholder={lang === 'he' ? 'ישראל ישראלי' : 'Jane Smith'}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
                  {t(lang, 'memberEmailLabel')}
                </label>
                <input
                  type="email"
                  value={addEmail}
                  onChange={e => setAddEmail(e.target.value)}
                  style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '8px', fontSize: '16px', boxSizing: 'border-box' }}
                  placeholder="member@example.com"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
                  {t(lang, 'memberRoleLabel')}
                </label>
                <select
                  value={addRole}
                  onChange={e => setAddRole(e.target.value)}
                  style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '8px', fontSize: '16px' }}
                >
                  <option value="MEMBER">{t(lang, 'roleMember')}</option>
                  <option value="MANAGER">{t(lang, 'roleManager')}</option>
                </select>
              </div>
              {addError && (
                <div style={{ padding: '12px', borderRadius: '8px', background: '#FEE2E2', color: '#991B1B', fontWeight: '600', fontSize: '14px' }}>
                  {addError}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
              <button
                onClick={addMemberManually}
                disabled={addLoading || !addName.trim() || !addEmail.trim()}
                style={{
                  flex: 1, padding: '14px',
                  background: addLoading || !addName.trim() || !addEmail.trim() ? '#9CA3AF' : '#10B981',
                  color: 'white', border: 'none', borderRadius: '8px',
                  fontSize: '16px', fontWeight: '600',
                  cursor: addLoading || !addName.trim() || !addEmail.trim() ? 'not-allowed' : 'pointer',
                  minHeight: '48px'
                }}
              >
                {addLoading ? t(lang, 'addingMember') : t(lang, 'addMemberBtn')}
              </button>
              <button
                onClick={closeAddMember}
                style={{
                  flex: 1, padding: '14px', background: '#F3F4F6',
                  color: '#374151', border: 'none', borderRadius: '8px',
                  fontSize: '16px', fontWeight: '600', cursor: 'pointer', minHeight: '48px'
                }}
              >
                {t(lang, 'cancel')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{
              background: '#F0FDF4', border: '2px solid #10B981',
              borderRadius: '12px', padding: '20px', marginBottom: '16px'
            }}>
              <div style={{ fontSize: '14px', color: '#059669', marginBottom: '12px', fontWeight: '600' }}>
                {t(lang, 'setupLinkReady')}
              </div>
              <div style={{
                background: 'white', padding: '12px', borderRadius: '8px',
                fontSize: '13px', wordBreak: 'break-all', color: '#374151',
                fontFamily: 'monospace', userSelect: 'all'
              }}>
                {setupLink}
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(setupLink)
                  alertDialog({ title: t(lang, 'linkCopied') })
                }}
                style={{
                  width: '100%', marginTop: '12px', padding: '10px',
                  background: '#10B981', color: 'white', border: 'none',
                  borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer'
                }}
              >
                {t(lang, 'copyLink')}
              </button>
            </div>
            <p style={{ fontSize: '14px', color: '#666', marginBottom: '20px' }}>
              {t(lang, 'setupLinkDesc')}
            </p>
            <button
              onClick={closeAddMember}
              style={{
                width: '100%', padding: '14px', background: '#F3F4F6',
                color: '#374151', border: 'none', borderRadius: '8px',
                fontSize: '16px', fontWeight: '600', cursor: 'pointer'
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
