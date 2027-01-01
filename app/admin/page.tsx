'use client'
import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { compressImage } from '@/lib/compressImage'
import { useLang } from '@/lib/language-context'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { t } from '@/lib/i18n'
import LanguageToggle from '@/components/LanguageToggle'
import { Category, Activity } from '@/components/admin/shared'
import { ActivityModal } from '@/components/admin/ActivityModal'
import { CategoryModal } from '@/components/admin/CategoryModal'
import { CategoryCard } from '@/components/admin/CategoryCard'

export default function Admin() {
  const router = useRouter()
  const { data: session, status } = useSession()
  const { lang } = useLang()
  const { confirm, alertDialog } = useConfirm()
  const errorTitle = lang === 'he' ? 'שגיאה' : 'Error'
  const [categories, setCategories] = useState<Category[]>([])
  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [showActivityModal, setShowActivityModal] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null)
  const [editingActivity, setEditingActivity] = useState<Partial<Activity> | null>(null)
  const [loading, setLoading] = useState(false)

  const userRole = (session?.user as any)?.role
  const householdId = (session?.user as any)?.householdId
  const userId = (session?.user as any)?.id
  const isManager = userRole === 'ADMIN' || userRole === 'MANAGER'

  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      router.push('/auth/login')
      return
    }
    if (!isManager) return // Will show access denied
    loadCategories()
  }, [status, session, householdId])

  async function loadCategories() {
    setLoading(true)
    try {
      const params = new URLSearchParams({ includeInactive: 'true' })
      if (householdId) params.set('householdId', householdId)
      const res = await fetch(`/api/categories?${params}`)
      const data = await res.json()
      setCategories(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to load categories:', err)
    } finally {
      setLoading(false)
    }
  }

  async function saveCategory() {
    if (!editingCategory?.name) return alertDialog({ title: t(lang, 'nameRequired2') })

    try {
      const method = editingCategory.id ? 'PUT' : 'POST'
      const payload = {
        ...editingCategory,
        householdId: householdId || editingCategory.householdId
      }
      const res = await fetch('/api/categories', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) throw new Error('Failed to save category')

      await loadCategories()
      setShowCategoryModal(false)
      setEditingCategory(null)
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    }
  }

  async function deleteCategory(id: string) {
    const cat = categories.find(c => c.id === id)
    const actCount = cat?.activities?.length || 0
    if (!(await confirm({ title: t(lang, 'deleteCategoryConfirm')(cat?.name || '', actCount), danger: true }))) return

    try {
      const res = await fetch(`/api/categories?id=${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete')
      const result = await res.json()
      const info = lang === 'he' ? 'נמחק!' : 'Deleted!'
      alertDialog({ title: info })
      await loadCategories()
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    }
  }

  async function saveActivity() {
    if (!editingActivity?.name || !editingActivity?.categoryId) {
      return alertDialog({ title: t(lang, 'nameAndCatRequired') })
    }

    try {
      const method = editingActivity.id ? 'PUT' : 'POST'
      const res = await fetch('/api/activities', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...editingActivity,
          createdById: userId || 'system'
        })
      })

      if (!res.ok) throw new Error('Failed to save activity')

      await loadCategories()
      setShowActivityModal(false)
      setEditingActivity(null)
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    }
  }

  async function deleteActivity(id: string) {
    const activity = categories.flatMap(c => c.activities || []).find(a => a.id === id)
    if (!(await confirm({ title: t(lang, 'deleteActivityConfirm')(activity?.name || ''), danger: true }))) return

    try {
      const res = await fetch(`/api/activities?id=${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete')
      const result = await res.json()
      const info = lang === 'he' ? 'נמחק!' : 'Deleted!'
      alertDialog({ title: info })
      await loadCategories()
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    }
  }

  const [resetting, setResetting] = useState(false)

  async function resetToDefaults() {
    if (!(await confirm({ title: t(lang, 'resetConfirm'), danger: true }))) return

    setResetting(true)
    try {
      const res = await fetch('/api/reset-defaults', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang })
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || 'Failed to reset')
      }
      await loadCategories()
      alertDialog({ title: t(lang, 'resetSuccess') })
    } catch (err: any) {
      alertDialog({ title: errorTitle, message: err.message })
    } finally {
      setResetting(false)
    }
  }

  function openCategoryModal(category?: Category) {
    setEditingCategory(category || {
      name: '',
      description: '',
      icon: '📌',
      color: '#3B82F6',
      position: categories.length,
      isActive: true
    })
    setShowCategoryModal(true)
  }

  function openActivityModal(categoryId: string, activity?: Activity) {
    setEditingActivity(activity || {
      categoryId,
      name: '',
      description: '',
      icon: '✓',
      defaultPoints: 10,
      frequency: 'DAILY',
      position: 0,
      isActive: true,
      requiresNote: false,
      requiresPhoto: false,
      requiresApproval: false
    })
    setShowActivityModal(true)
  }

  const categoryFileRef = useRef<HTMLInputElement>(null)
  const activityFileRef = useRef<HTMLInputElement>(null)

  const iconOptions = ['📌', '🏠', '🧹', '🍽️', '🧺', '🌱', '🔧', '💪', '📚', '🎯', '⭐', '✓', '✨', '🎨', '💼', '🛁', '🐕', '🚗', '🛒', '🍳', '🧴', '🪴', '📦', '🔑']
  const colorOptions = ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#14B8A6', '#F97316']

  async function handleImageUpload(file: File, target: 'category' | 'activity') {
    if (!file.type.startsWith('image/')) {
      alertDialog({ title: lang === 'he' ? 'יש לבחור קובץ תמונה (PNG, JPG, GIF, SVG, WebP)' : 'Please select an image file (PNG, JPG, GIF, SVG, WebP)' })
      return
    }
    const dataUri = await compressImage(file)
    if (target === 'category') {
      setEditingCategory(prev => prev ? { ...prev, icon: dataUri } : prev)
    } else {
      setEditingActivity(prev => prev ? { ...prev, icon: dataUri } : prev)
    }
  }

  // Loading state
  if (status === 'loading') {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
          <div style={{ color: '#666', fontWeight: '600' }}>{t(lang, 'loading')}</div>
        </div>
      </div>
    )
  }

  // Access denied
  if (session && !isManager) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '60vh',
        padding: '20px',
        fontFamily: 'system-ui'
      }}>
        <div style={{
          textAlign: 'center',
          background: 'white',
          borderRadius: '20px',
          padding: '40px',
          maxWidth: '400px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.1)'
        }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>🚫</div>
          <h2 style={{ margin: '0 0 12px', fontSize: '24px', fontWeight: '800', color: '#1F2937' }}>
            {t(lang, 'managersOnly')}
          </h2>
          <p style={{ color: '#6B7280', margin: '0 0 24px', lineHeight: '1.5' }}>
            {t(lang, 'managersOnlyDesc')}
          </p>
          <button
            onClick={() => router.push('/')}
            style={{
              padding: '12px 24px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '12px',
              fontSize: '16px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            {t(lang, 'goHome')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: 'clamp(12px, 3vw, 24px)', maxWidth: '1400px', margin: '0 auto', fontFamily: 'system-ui' }}>
      <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
        <LanguageToggle />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'clamp(16px, 4vw, 32px)', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(20px, 5vw, 32px)', fontWeight: '800', margin: '0 0 4px' }}>{t(lang, 'manageActivitiesTitle')}</h1>
          <p style={{ margin: 0, color: '#6B7280', fontSize: '14px' }}>
            {t(lang, 'adminRoleLabel')(userRole || '')}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={() => openCategoryModal()}
            style={{
              padding: 'clamp(10px, 2.5vw, 12px) clamp(16px, 4vw, 24px)',
              minHeight: '44px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '12px',
              fontSize: 'clamp(14px, 3.5vw, 16px)',
              fontWeight: '700',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              WebkitTapHighlightColor: 'transparent',
              boxShadow: '0 4px 12px rgba(102,126,234,0.3)'
            }}
          >
            {t(lang, 'newCategory')}
          </button>
          <button
            onClick={resetToDefaults}
            disabled={resetting}
            style={{
              padding: 'clamp(10px, 2.5vw, 12px) clamp(16px, 4vw, 24px)',
              minHeight: '44px',
              background: resetting ? '#E5E7EB' : '#FEF3C7',
              color: '#92400E',
              border: '2px solid #FCD34D',
              borderRadius: '12px',
              fontSize: 'clamp(13px, 3vw, 14px)',
              fontWeight: '700',
              cursor: resetting ? 'not-allowed' : 'pointer',
              whiteSpace: 'nowrap',
              WebkitTapHighlightColor: 'transparent',
              opacity: resetting ? 0.6 : 1
            }}
          >
            {resetting ? t(lang, 'resetting') : t(lang, 'resetToDefaults')}
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>⏳</div>
          <div>{t(lang, 'loading')}</div>
        </div>
      ) : categories.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: 'white',
          borderRadius: '20px',
          border: '2px dashed #E5E7EB'
        }}>
          <div style={{ fontSize: '64px', marginBottom: '16px' }}>📋</div>
          <h3 style={{ margin: '0 0 8px', fontSize: '22px', fontWeight: '700', color: '#1F2937' }}>
            {t(lang, 'noCategoriesYet')}
          </h3>
          <p style={{ margin: '0 0 24px', color: '#6B7280', lineHeight: '1.5' }}>
            {t(lang, 'noCategoriesDesc')}
          </p>
          <button
            onClick={() => openCategoryModal()}
            style={{
              padding: '12px 24px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '12px',
              fontSize: '16px',
              fontWeight: '700',
              cursor: 'pointer'
            }}
          >
            {t(lang, 'createFirstCategory')}
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))', gap: 'clamp(12px, 3vw, 24px)' }}>
          {categories.map(category => (
            <CategoryCard key={category.id}
              category={category}
              lang={lang}
              openCategoryModal={openCategoryModal}
              deleteCategory={deleteCategory}
              openActivityModal={openActivityModal}
              deleteActivity={deleteActivity}
            />
          ))}
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && editingCategory && (
        <CategoryModal
          editingCategory={editingCategory}
          lang={lang}
          setEditingCategory={setEditingCategory}
          iconOptions={iconOptions}
          categoryFileRef={categoryFileRef}
          handleImageUpload={handleImageUpload}
          colorOptions={colorOptions}
          saveCategory={saveCategory}
          setShowCategoryModal={setShowCategoryModal}
        />
      )}

      {/* Activity Modal */}
      {showActivityModal && editingActivity && (
        <ActivityModal
          editingActivity={editingActivity}
          lang={lang}
          setEditingActivity={setEditingActivity}
          iconOptions={iconOptions}
          activityFileRef={activityFileRef}
          handleImageUpload={handleImageUpload}
          saveActivity={saveActivity}
          setShowActivityModal={setShowActivityModal}
        />
      )}
    </div>
  )
}
