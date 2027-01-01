'use client'
import React, { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import LanguageToggle from '@/components/LanguageToggle'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { PRODUCT_ADMIN_EMAIL, PendingUser, HouseholdMember, Household } from '@/components/product-admin/shared'
import { HouseholdCard } from '@/components/product-admin/HouseholdCard'
import { PendingCard } from '@/components/product-admin/PendingCard'
import { InviteFamilyForm } from '@/components/product-admin/InviteFamilyForm'

export default function ProductAdminPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { confirm } = useConfirm()
  const [pending, setPending] = useState<PendingUser[]>([])
  const [households, setHouseholds] = useState<Household[]>([])
  const [loading, setLoading] = useState(true)
  const [approvingId, setApprovingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [familyNames, setFamilyNames] = useState<Record<string, string>>({})
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null)
  const [expandedHousehold, setExpandedHousehold] = useState<string | null>(null)

  // Invite form
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteName, setInviteName] = useState('')
  const [inviteFamily, setInviteFamily] = useState('')
  const [inviteLang, setInviteLang] = useState<'he' | 'en'>('he')
  const [inviting, setInviting] = useState(false)
  const [generatedLink, setGeneratedLink] = useState<{ url: string; familyName: string; email: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const sessionUser = session?.user as any
  const isAdmin = sessionUser?.email === PRODUCT_ADMIN_EMAIL

  useEffect(() => {
    if (status === 'loading') return
    if (!session) { router.push('/auth/login'); return }
    if (!isAdmin) return
    loadData()
  }, [status, session])

  async function loadData() {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/families')
      const data = await res.json()
      setPending(data.pending || [])
      setHouseholds(data.households || [])
    } catch (e) {
      console.error('Failed to load families:', e)
    } finally {
      setLoading(false)
    }
  }

  function showToast(msg: string, ok = true) {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 3500)
  }

  async function handleApprove(user: PendingUser) {
    const name = familyNames[user.id] || `משפחת ${user.name || user.email}`
    setApprovingId(user.id)
    try {
      const res = await fetch('/api/admin/families', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, familyName: name, lang: user.language }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'שגיאה')
      showToast(`✅ ${user.name || user.email} אושר! משפחה: ${data.householdName}`)
      await loadData()
    } catch (e: any) {
      showToast(`❌ ${e.message}`, false)
    } finally {
      setApprovingId(null)
    }
  }

  async function handleDelete(household: Household) {
    const confirmed = await confirm({
      title: `למחוק את משפחת "${household.name}"?`,
      message: 'כל הנתונים שלה יימחקו. לא ניתן לבטל פעולה זו.',
      danger: true,
    })
    if (!confirmed) return
    setDeletingId(household.id)
    try {
      const res = await fetch('/api/admin/families', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ householdId: household.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'שגיאה')
      showToast(`🗑️ משפחת "${household.name}" נמחקה (${data.memberCount} חברים הוסרו)`)
      await loadData()
    } catch (e: any) {
      showToast(`❌ ${e.message}`, false)
    } finally {
      setDeletingId(null)
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!inviteEmail.trim()) return
    if (!inviteFamily.trim()) return
    setInviting(true)
    setGeneratedLink(null)
    try {
      const res = await fetch('/api/admin/families', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'invite',
          email: inviteEmail.trim(),
          name: inviteName.trim() || undefined,
          familyName: inviteFamily.trim(),
          lang: inviteLang,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'שגיאה')
      setGeneratedLink({ url: data.setupLink, familyName: data.familyName, email: data.email })
      setInviteEmail('')
      setInviteName('')
      setInviteFamily('')
      showToast(`✅ קישור הוזמן עבור ${data.email}`)
      await loadData()
    } catch (e: any) {
      showToast(`❌ ${e.message}`, false)
    } finally {
      setInviting(false)
    }
  }

  function copyLink(url: string) {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('he-IL', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  }

  // ── Not loaded yet ───────────────────────────────────────────────────────
  if (status === 'loading') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <div style={{ color: '#6b7280' }}>טוען...</div>
        </div>
      </div>
    )
  }

  // ── Access denied ────────────────────────────────────────────────────────
  if (!isAdmin) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui', background: '#f9fafb' }}>
        <div style={{ textAlign: 'center', background: 'white', borderRadius: '24px', padding: '48px', boxShadow: '0 8px 32px rgba(0,0,0,0.1)' }}>
          <div style={{ fontSize: '56px', marginBottom: '16px' }}>🚫</div>
          <h1 style={{ margin: '0 0 8px', color: '#1f2937' }}>אין גישה</h1>
          <p style={{ color: '#6b7280', margin: '0 0 24px' }}>דף זה שמור למנהל המוצר בלבד.</p>
          <button onClick={() => router.push('/')}
            style={{ padding: '12px 24px', background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '700', cursor: 'pointer' }}>
            חזרה לבית
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #f9fafb 0%, #f3f4f6 100%)', fontFamily: 'system-ui', paddingBottom: '40px' }}>

      {/* Toast */}
      {toast && (
        <div style={{
          position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)',
          background: toast.ok ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #ef4444, #dc2626)',
          color: 'white', padding: '14px 28px', borderRadius: '16px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)', fontWeight: '700', zIndex: 10000,
          fontSize: '15px', whiteSpace: 'nowrap',
        }}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #1f2937 0%, #374151 100%)',
        color: 'white', padding: 'clamp(16px, 4vw, 24px)',
        boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
      }}>
        <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 'clamp(20px, 5vw, 28px)', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '10px' }}>
              🛡️ מנהל מוצר
            </h1>
            <p style={{ margin: '4px 0 0', opacity: 0.75, fontSize: 'clamp(12px, 3vw, 14px)' }}>
              ניהול משפחות ואישורי רישום
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <LanguageToggle />
            <button onClick={() => router.push('/')}
              style={{ padding: '10px 16px', background: 'rgba(255,255,255,0.15)', border: '2px solid rgba(255,255,255,0.3)', borderRadius: '12px', color: 'white', fontSize: '13px', fontWeight: '700', cursor: 'pointer' }}>
              🏠 בית
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: '860px', margin: '0 auto', padding: 'clamp(16px, 4vw, 28px) clamp(12px, 3vw, 24px)' }}>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '60px 0' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
            <div style={{ color: '#6b7280' }}>טוען נתונים...</div>
          </div>
        ) : (
          <>
            {/* ── Section: Invite new family head ───────────────────────── */}
            <InviteFamilyForm
              handleInvite={handleInvite}
              inviteEmail={inviteEmail}
              setInviteEmail={setInviteEmail}
              inviteName={inviteName}
              setInviteName={setInviteName}
              inviteFamily={inviteFamily}
              setInviteFamily={setInviteFamily}
              inviteLang={inviteLang}
              setInviteLang={setInviteLang}
              inviting={inviting}
              generatedLink={generatedLink}
              copyLink={copyLink}
              copied={copied}
            />

            {/* ── Section: Pending approvals ─────────────────────────────── */}
            <div style={{ marginBottom: '32px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <div style={{ fontSize: '24px' }}>⏳</div>
                <div>
                  <h2 style={{ margin: 0, fontSize: 'clamp(17px, 4vw, 21px)', fontWeight: '800', color: '#1f2937' }}>
                    ממתינים לאישור
                  </h2>
                  <p style={{ margin: '2px 0 0', color: '#6b7280', fontSize: '13px' }}>
                    {pending.length === 0 ? 'אין בקשות ממתינות' : `${pending.length} בקש${pending.length === 1 ? 'ה' : 'ות'} מחכות לאישור`}
                  </p>
                </div>
              </div>

              {pending.length === 0 ? (
                <div style={{ background: 'white', borderRadius: '18px', padding: '32px', textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', color: '#9ca3af' }}>
                  <div style={{ fontSize: '36px', marginBottom: '10px' }}>✅</div>
                  <div style={{ fontWeight: '600' }}>אין בקשות ממתינות כרגע</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {pending.map(user => (
                    <PendingCard key={user.id}
                      user={user}
                      formatDate={formatDate}
                      familyNames={familyNames} setFamilyNames={setFamilyNames}
                      handleApprove={handleApprove}
                      approvingId={approvingId}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* ── Section: Active households ────────────────────────────── */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <div style={{ fontSize: '24px' }}>🏡</div>
                <div>
                  <h2 style={{ margin: 0, fontSize: 'clamp(17px, 4vw, 21px)', fontWeight: '800', color: '#1f2937' }}>
                    משפחות פעילות
                  </h2>
                  <p style={{ margin: '2px 0 0', color: '#6b7280', fontSize: '13px' }}>
                    {households.length === 0 ? 'אין משפחות רשומות' : `${households.length} משפח${households.length === 1 ? 'ה' : 'ות'} במערכת`}
                  </p>
                </div>
              </div>

              {households.length === 0 ? (
                <div style={{ background: 'white', borderRadius: '18px', padding: '32px', textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', color: '#9ca3af' }}>
                  <div style={{ fontSize: '36px', marginBottom: '10px' }}>🏡</div>
                  <div style={{ fontWeight: '600' }}>אין משפחות רשומות עדיין</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {households.map(hh => {
                    const admin = hh.members.find(m => m.role === 'ADMIN')
                    const isExpanded = expandedHousehold === hh.id
                    return (
                      <HouseholdCard key={hh.id}
                        hh={hh}
                        admin={admin}
                        formatDate={formatDate}
                        setExpandedHousehold={setExpandedHousehold}
                        isExpanded={isExpanded}
                        handleDelete={handleDelete}
                        deletingId={deletingId}
                      />
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
