'use client'
import { useEffect, useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useLang } from '@/lib/language-context'
import { t } from '@/lib/i18n'
import LanguageToggle from '@/components/LanguageToggle'
import Sheet from '@/components/ui/Sheet'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { User } from '@/components/users/shared'
import { ResetPasswordModal } from '@/components/users/ResetPasswordModal'
import { InviteModal } from '@/components/users/InviteModal'
import { AddMemberModal } from '@/components/users/AddMemberModal'
import { EditMemberModal } from '@/components/users/EditMemberModal'
import { MemberCard } from '@/components/users/MemberCard'

export default function UsersPage(){
  const { data: session, update: updateSession } = useSession()
  const router = useRouter()
  const { lang } = useLang()
  const { confirm, alertDialog } = useConfirm()
  const errorTitle = lang === 'he' ? 'שגיאה' : 'Error'
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteCode, setInviteCode] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [resetTarget, setResetTarget] = useState<User | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetLoading, setResetLoading] = useState(false)

  // Add member manually
  const [showAddMemberModal, setShowAddMemberModal] = useState(false)
  const [showAddChooser, setShowAddChooser] = useState(false)
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(null)
  const [addName, setAddName] = useState('')
  const [addEmail, setAddEmail] = useState('')
  const [addRole, setAddRole] = useState('MEMBER')
  const [addLoading, setAddLoading] = useState(false)
  const [setupLink, setSetupLink] = useState('')
  const [addError, setAddError] = useState('')

  // Delete family
  const [deletingFamily, setDeletingFamily] = useState(false)

  useEffect(() => { loadUsers() }, [session])

  async function loadUsers() {
    const householdId = (session?.user as any)?.householdId
    if (!householdId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/users?householdId=${householdId}`)
      const data = await res.json()
      setUsers(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to load users:', err)
    } finally {
      setLoading(false)
    }
  }

  async function updateUser(userId: string, updates: Partial<User>) {
    try {
      const res = await fetch('/api/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: userId, ...updates })
      })

      if (!res.ok) throw new Error('Failed to update user')

      await updateSession()
      await loadUsers()
      setShowEditModal(false)
      setEditingUser(null)
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    }
  }

  async function removeUser(userId: string) {
    if (!(await confirm({ title: t(lang, 'removeConfirm'), danger: true }))) return

    try {
      const res = await fetch('/api/users', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: userId })
      })

      if (!res.ok) throw new Error('Failed to remove user')
      await loadUsers()
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    }
  }

  async function generateInvite() {
    setInviteLoading(true)
    try {
      const householdId = (session?.user as any)?.householdId
      if (!householdId) throw new Error('No household found')

      const res = await fetch('/api/households', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generateInvite',
          householdId,
          email: inviteEmail || undefined
        })
      })

      if (!res.ok) throw new Error('Failed to generate invite')
      const data = await res.json()
      setInviteCode(data.code)
      setInviteEmail('')
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    } finally {
      setInviteLoading(false)
    }
  }

  async function resetUserPassword() {
    if (!resetTarget || !resetPassword) return
    setResetLoading(true)
    try {
      const res = await fetch('/api/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: resetTarget.id, newPassword: resetPassword })
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || 'Failed')
      }
      setResetTarget(null)
      setResetPassword('')
      alertDialog({ title: t(lang, 'passwordResetSuccess') })
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    } finally {
      setResetLoading(false)
    }
  }

  async function addMemberManually() {
    if (!addName.trim() || !addEmail.trim()) return
    setAddLoading(true)
    setAddError('')
    try {
      const res = await fetch('/api/users/add-member', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: addName.trim(), email: addEmail.trim(), role: addRole })
      })
      const data = await res.json()
      if (!res.ok) { setAddError(data.error || 'Error'); return }
      setSetupLink(data.setupLink)
      await loadUsers()
    } catch (err: any) {
      setAddError(err.message)
    } finally {
      setAddLoading(false)
    }
  }

  function closeAddMember() {
    setShowAddMemberModal(false)
    setAddName('')
    setAddEmail('')
    setAddRole('MEMBER')
    setSetupLink('')
    setAddError('')
  }

  async function deleteFamily() {
    const confirmMsg = t(lang, 'deleteFamilyConfirm') as string
    if (!(await confirm({ title: confirmMsg, danger: true }))) return
    setDeletingFamily(true)
    try {
      const res = await fetch('/api/households', { method: 'DELETE' })
      if (!res.ok) {
        const d = await res.json()
        alertDialog({ title: errorTitle, message: d.error || 'Error deleting family' })
        setDeletingFamily(false)
        return
      }
      await signOut({ redirect: false })
      window.location.href = '/auth/register'
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
      setDeletingFamily(false)
    }
  }

  function openEditModal(user: User) {
    setEditingUser(user)
    setShowEditModal(true)
  }

  const isAdmin = (session?.user as any)?.role === 'ADMIN'
  const isManager = isAdmin || (session?.user as any)?.role === 'MANAGER'

  return (
    <div style={{
      padding: 'clamp(12px, 3vw, 24px)',
      maxWidth: '1000px',
      margin: '0 auto',
      fontFamily: 'system-ui'
    }}>
      <div style={{ marginBottom: 'clamp(16px, 4vw, 32px)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
          <LanguageToggle />
          {isManager && (
            <button
              onClick={() => setShowAddChooser(true)}
              style={{
                padding: '10px 16px',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                border: 'none',
                borderRadius: '8px',
                fontSize: 'clamp(13px, 3.5vw, 14px)',
                fontWeight: '700',
                cursor: 'pointer',
                color: 'white',
                minHeight: '44px',
                WebkitTapHighlightColor: 'transparent'
              }}
            >
              + {lang === 'he' ? 'הוסף חבר משפחה' : 'Add member'}
            </button>
          )}
        </div>
        <h1 style={{
          fontSize: 'clamp(24px, 6vw, 36px)',
          fontWeight: '800',
          margin: '0 0 8px',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          {t(lang, 'teamMembers')}
        </h1>
        <p style={{ color: '#666', margin: 0, fontSize: 'clamp(13px, 3.5vw, 16px)' }}>{t(lang, 'manageMembers')}</p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 'clamp(40px, 10vw, 60px) 0', color: '#666' }}>
          <div style={{ fontSize: 'clamp(36px, 10vw, 48px)', marginBottom: '16px' }}>⏳</div>
          <div style={{ fontSize: 'clamp(14px, 3.5vw, 16px)' }}>{t(lang, 'loading')}</div>
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))',
          gap: 'clamp(12px, 3vw, 20px)'
        }}>
          {users.map(user => {
            const isCurrentUser = (session?.user as any)?.id === user.id
            const isPending = !!user.setupPending

            return (
              <MemberCard key={user.id}
                user={user}
                isCurrentUser={isCurrentUser}
                lang={lang}
                isPending={isPending}
                isManager={isManager}
                setMenuOpenFor={setMenuOpenFor}
                menuOpenFor={menuOpenFor}
                openEditModal={openEditModal}
                setResetTarget={setResetTarget}
                setResetPassword={setResetPassword}
                removeUser={removeUser}
              />
            )
          })}
        </div>
      )}

      {/* Add member chooser */}
      <Sheet open={showAddChooser} onClose={() => setShowAddChooser(false)} title={lang === 'he' ? 'הוסף חבר משפחה' : 'Add member'}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            onClick={() => { setShowAddChooser(false); setShowInviteModal(true) }}
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', background: 'var(--color-surface)', border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer', textAlign: 'start', fontFamily: 'inherit', WebkitTapHighlightColor: 'transparent' }}
          >
            <span style={{ fontSize: 24 }} aria-hidden="true">✉️</span>
            <span>
              <span style={{ display: 'block', fontWeight: 700, fontSize: 'clamp(14px,3.8vw,15px)', color: 'var(--color-ink)' }}>{t(lang, 'inviteMember')}</span>
              <span style={{ display: 'block', fontSize: 'clamp(11px,3vw,12.5px)', color: 'var(--color-muted)' }}>
                {lang === 'he' ? 'שלחו קוד הזמנה — הם נרשמים בעצמם' : 'Send an invite code — they sign up themselves'}
              </span>
            </span>
          </button>
          <button
            onClick={() => { setShowAddChooser(false); setShowAddMemberModal(true) }}
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', background: 'var(--color-surface)', border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer', textAlign: 'start', fontFamily: 'inherit', WebkitTapHighlightColor: 'transparent' }}
          >
            <span style={{ fontSize: 24 }} aria-hidden="true">👤</span>
            <span>
              <span style={{ display: 'block', fontWeight: 700, fontSize: 'clamp(14px,3.8vw,15px)', color: 'var(--color-ink)' }}>{t(lang, 'addMemberManually')}</span>
              <span style={{ display: 'block', fontSize: 'clamp(11px,3vw,12.5px)', color: 'var(--color-muted)' }}>
                {lang === 'he' ? 'צרו חשבון עבורם עכשיו (למשל לילדים)' : 'Create their account now (e.g. for kids)'}
              </span>
            </span>
          </button>
        </div>
      </Sheet>

      {/* Delete Family button - ADMIN only */}
      {isAdmin && (
        <div style={{ marginTop: '48px', paddingTop: '32px', borderTop: '2px solid #FEE2E2' }}>
          <button
            onClick={deleteFamily}
            disabled={deletingFamily}
            style={{
              padding: '14px 24px',
              background: deletingFamily ? '#9CA3AF' : '#FEE2E2',
              border: '2px solid #FECACA',
              borderRadius: '12px',
              fontSize: '15px',
              fontWeight: '700',
              cursor: deletingFamily ? 'not-allowed' : 'pointer',
              color: '#991B1B',
              WebkitTapHighlightColor: 'transparent'
            }}
          >
            {deletingFamily ? t(lang, 'deletingFamily') : t(lang, 'deleteFamily')}
          </button>
          <p style={{ fontSize: '13px', color: '#9CA3AF', marginTop: '8px' }}>
            {lang === 'he'
              ? 'פעולה זו תמחק את כל המשפחה לצמיתות ולא ניתן לבטלה.'
              : 'This will permanently delete the entire family and cannot be undone.'}
          </p>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && editingUser && (
        <EditMemberModal
          lang={lang}
          editingUser={editingUser}
          setEditingUser={setEditingUser}
          updateUser={updateUser}
          setShowEditModal={setShowEditModal}
        />
      )}

      {/* Add Member Manually Modal */}
      {showAddMemberModal && (
        <AddMemberModal
          lang={lang}
          setupLink={setupLink}
          addName={addName}
          setAddName={setAddName}
          addEmail={addEmail}
          setAddEmail={setAddEmail}
          addRole={addRole}
          setAddRole={setAddRole}
          addError={addError}
          addMemberManually={addMemberManually}
          addLoading={addLoading}
          closeAddMember={closeAddMember}
          alertDialog={alertDialog}
        />
      )}

      {/* Invite Member Modal */}
      {showInviteModal && (
        <InviteModal
          lang={lang}
          inviteCode={inviteCode}
          inviteEmail={inviteEmail}
          setInviteEmail={setInviteEmail}
          generateInvite={generateInvite}
          inviteLoading={inviteLoading}
          setShowInviteModal={setShowInviteModal}
          alertDialog={alertDialog}
          setInviteCode={setInviteCode}
        />
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <ResetPasswordModal
          lang={lang}
          resetTarget={resetTarget}
          resetPassword={resetPassword}
          setResetPassword={setResetPassword}
          resetUserPassword={resetUserPassword}
          resetLoading={resetLoading}
          setResetTarget={setResetTarget}
        />
      )}
    </div>
  )
}
