'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { User, getGradientColors } from '@/components/users/shared'

type Props = {
  user: User
  isCurrentUser: boolean
  lang: Lang
  isPending: boolean
  isManager: boolean
  setMenuOpenFor: React.Dispatch<React.SetStateAction<string | null>>
  menuOpenFor: string | null
  openEditModal: (user: User) => void
  setResetTarget: React.Dispatch<React.SetStateAction<User | null>>
  setResetPassword: React.Dispatch<React.SetStateAction<string>>
  removeUser: (userId: string) => Promise<void>
}

export function MemberCard({ user, isCurrentUser, lang, isPending, isManager, setMenuOpenFor, menuOpenFor, openEditModal, setResetTarget, setResetPassword, removeUser }: Props) {
  return (
    <div
      style={{
        background: 'white',
        border: isCurrentUser ? '3px solid #667eea' : '2px solid #E5E7EB',
        borderRadius: '16px',
        padding: 'clamp(16px, 4vw, 24px)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
        transition: 'transform 0.2s, box-shadow 0.2s',
        position: 'relative',
        WebkitTapHighlightColor: 'transparent'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)'
        e.currentTarget.style.boxShadow = '0 8px 16px rgba(0,0,0,0.1)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)'
        e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.05)'
      }}
    >
      {isCurrentUser && (
        <div style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          background: '#667eea',
          color: 'white',
          padding: '4px 12px',
          borderRadius: '8px',
          fontSize: '12px',
          fontWeight: '700'
        }}>
          {t(lang, 'youBadge')}
        </div>
      )}

      {isPending && (
        <div style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          background: '#FEF3C7',
          color: '#92400E',
          padding: '4px 10px',
          borderRadius: '8px',
          fontSize: '11px',
          fontWeight: '700'
        }}>
          {t(lang, 'pendingSetup')}
        </div>
      )}

      {/* Avatar */}
      <div style={{
        width: 'clamp(64px, 16vw, 80px)',
        height: 'clamp(64px, 16vw, 80px)',
        borderRadius: '50%',
        background: isPending
          ? 'linear-gradient(135deg, #D1D5DB, #9CA3AF)'
          : `linear-gradient(135deg, ${getGradientColors(user.name || user.email)})`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 'clamp(28px, 7vw, 36px)',
        fontWeight: '700',
        color: 'white',
        margin: '0 auto clamp(12px, 3vw, 16px)'
      }}>
        {isPending ? '⏳' : (user.name || user.email).charAt(0).toUpperCase()}
      </div>

      {/* User Info */}
      <div style={{ textAlign: 'center', marginBottom: 'clamp(12px, 3vw, 16px)' }}>
        <div style={{
          fontSize: 'clamp(16px, 4vw, 20px)',
          fontWeight: '700',
          marginBottom: '4px',
          wordBreak: 'break-word'
        }}>
          {user.name || t(lang, 'unnamed')}
        </div>
        <div style={{
          fontSize: 'clamp(12px, 3vw, 14px)',
          color: '#666',
          marginBottom: '8px',
          wordBreak: 'break-all'
        }}>
          {user.email}
        </div>

        {/* Role Badge */}
        <div style={{
          display: 'inline-block',
          padding: '6px 16px',
          borderRadius: '20px',
          fontSize: 'clamp(10px, 2.5vw, 12px)',
          fontWeight: '700',
          background: user.role === 'ADMIN' ? '#FEF3C7' : user.role === 'MANAGER' ? '#E0E7FF' : '#DBEAFE',
          color: user.role === 'ADMIN' ? '#92400E' : user.role === 'MANAGER' ? '#3730A3' : '#1E40AF'
        }}>
          {user.role === 'ADMIN' ? t(lang, 'roleAdmin') : user.role === 'MANAGER' ? t(lang, 'roleManager') : t(lang, 'roleMember')}
        </div>
      </div>

      {/* Member Since */}
      <div style={{
        fontSize: 'clamp(11px, 2.5vw, 12px)',
        color: '#999',
        textAlign: 'center',
        marginBottom: 'clamp(12px, 3vw, 16px)',
        paddingTop: 'clamp(10px, 2.5vw, 12px)',
        borderTop: '1px solid #E5E7EB'
      }}>
        {t(lang, 'memberSince')} {new Date(user.createdAt).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        })}
      </div>

      {/* Actions — collapsed behind a ⋯ menu */}
      {isManager && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button
            onClick={() => setMenuOpenFor(menuOpenFor === user.id ? null : user.id)}
            aria-label={lang === 'he' ? 'פעולות' : 'Actions'}
            aria-expanded={menuOpenFor === user.id}
            style={{
              alignSelf: 'flex-end',
              minHeight: '44px', minWidth: '44px',
              padding: '6px 12px',
              background: menuOpenFor === user.id ? '#E5E7EB' : '#F3F4F6',
              border: 'none', borderRadius: '8px',
              fontSize: '18px', fontWeight: '800', lineHeight: 1,
              cursor: 'pointer', color: '#374151',
              WebkitTapHighlightColor: 'transparent'
            }}
          >
            ⋯
          </button>
          {menuOpenFor === user.id && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <button
                onClick={() => { setMenuOpenFor(null); openEditModal(user) }}
                style={{
                  minHeight: '44px', padding: 'clamp(8px, 2vw, 10px)',
                  background: '#F3F4F6', border: 'none', borderRadius: '8px',
                  fontSize: 'clamp(12px, 3vw, 14px)', fontWeight: '600',
                  cursor: 'pointer', color: '#374151', WebkitTapHighlightColor: 'transparent'
                }}
              >
                ✏️ {t(lang, 'edit')}
              </button>
              {!isCurrentUser && !isPending && (
                <button
                  onClick={() => { setMenuOpenFor(null); setResetTarget(user); setResetPassword('') }}
                  style={{
                    minHeight: '44px', padding: 'clamp(8px, 2vw, 10px)',
                    background: '#FFF7ED', border: 'none', borderRadius: '8px',
                    fontSize: 'clamp(12px, 3vw, 14px)', fontWeight: '600',
                    cursor: 'pointer', color: '#92400E', WebkitTapHighlightColor: 'transparent'
                  }}
                >
                  🔑 {t(lang, 'resetPassword')}
                </button>
              )}
              {!isCurrentUser && (
                <button
                  onClick={() => { setMenuOpenFor(null); removeUser(user.id) }}
                  style={{
                    minHeight: '44px', padding: 'clamp(8px, 2vw, 10px)',
                    background: '#FEE2E2', border: 'none', borderRadius: '8px',
                    fontSize: 'clamp(12px, 3vw, 14px)', fontWeight: '600',
                    cursor: 'pointer', color: '#991B1B', WebkitTapHighlightColor: 'transparent'
                  }}
                >
                  🗑️ {t(lang, 'remove')}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
