'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { User } from '@/components/users/shared'

type Props = {
  lang: Lang
  editingUser: User
  setEditingUser: React.Dispatch<React.SetStateAction<User | null>>
  updateUser: (userId: string, updates: Partial<User>) => Promise<void>
  setShowEditModal: React.Dispatch<React.SetStateAction<boolean>>
}

export function EditMemberModal({ lang, editingUser, setEditingUser, updateUser, setShowEditModal }: Props) {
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
          {t(lang, 'editUser')}
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
              {t(lang, 'nameLabel')}
            </label>
            <input
              type="text"
              value={editingUser.name || ''}
              onChange={e => setEditingUser({ ...editingUser, name: e.target.value })}
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #E5E7EB',
                borderRadius: '8px',
                fontSize: '16px'
              }}
              placeholder="Enter user name"
            />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '600' }}>
              {t(lang, 'roleLabel')}
            </label>
            <select
              value={editingUser.role}
              onChange={e => setEditingUser({ ...editingUser, role: e.target.value })}
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #E5E7EB',
                borderRadius: '8px',
                fontSize: '16px'
              }}
            >
              <option value="MEMBER">{t(lang, 'roleMember')}</option>
              <option value="MANAGER">{t(lang, 'roleManager')}</option>
              <option value="ADMIN">{t(lang, 'roleAdmin')}</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
          <button
            onClick={() => updateUser(editingUser.id, {
              name: editingUser.name,
              role: editingUser.role
            })}
            style={{
              flex: 1,
              padding: '14px',
              background: '#667eea',
              color: 'white',
              border: 'none',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            {t(lang, 'saveChanges')}
          </button>
          <button
            onClick={() => {
              setShowEditModal(false)
              setEditingUser(null)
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
              cursor: 'pointer'
            }}
          >
            {t(lang, 'cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
