'use client'
import React from 'react'
import IconDisplay, { isImageIcon } from '@/components/IconDisplay'
import { t, type Lang } from '@/lib/i18n'
import { Category } from '@/components/admin/shared'

type Props = {
  editingCategory: Partial<Category>
  lang: Lang
  setEditingCategory: React.Dispatch<React.SetStateAction<Partial<Category> | null>>
  iconOptions: string[]
  categoryFileRef: React.RefObject<HTMLInputElement | null>
  handleImageUpload: (file: File, target: "category" | "activity") => Promise<void>
  colorOptions: string[]
  saveCategory: () => Promise<void>
  setShowCategoryModal: React.Dispatch<React.SetStateAction<boolean>>
}

export function CategoryModal({ editingCategory, lang, setEditingCategory, iconOptions, categoryFileRef, handleImageUpload, colorOptions, saveCategory, setShowCategoryModal }: Props) {
  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.6)', display: 'flex',
      alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '16px'
    }}>
      <div style={{
        background: 'white', borderRadius: '20px', padding: 'clamp(20px, 5vw, 32px)',
        maxWidth: '500px', width: '100%', maxHeight: '90vh', overflow: 'auto'
      }}>
        <h2 style={{ margin: '0 0 clamp(16px, 4vw, 24px)', fontSize: 'clamp(18px, 4.5vw, 24px)', fontWeight: '800' }}>
          {editingCategory.id ? t(lang, 'editCategory') : t(lang, 'newCategoryModal')}
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'iconLabel')}</label>

            {/* Current icon preview */}
            {editingCategory.icon && (
              <div style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ padding: '8px', background: '#F3F4F6', borderRadius: '10px', border: '2px solid #667eea' }}>
                  <IconDisplay icon={editingCategory.icon} fallback="📌" size={32} />
                </div>
                {isImageIcon(editingCategory.icon) && (
                  <button onClick={() => setEditingCategory({ ...editingCategory, icon: '📌' })}
                    style={{ padding: '6px 12px', background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', color: '#991B1B' }}>
                    {t(lang, 'removeImage')}
                  </button>
                )}
              </div>
            )}

            {/* Preset emoji grid */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
              {iconOptions.map(icon => (
                <button key={icon} onClick={() => setEditingCategory({ ...editingCategory, icon })}
                  style={{
                    padding: '8px', minHeight: '44px', minWidth: '44px', fontSize: 'clamp(20px, 5vw, 24px)',
                    background: editingCategory.icon === icon ? '#E0E7FF' : '#F3F4F6',
                    border: editingCategory.icon === icon ? '2px solid #667eea' : '1px solid #E5E7EB',
                    borderRadius: '10px', cursor: 'pointer', WebkitTapHighlightColor: 'transparent'
                  }}>{icon}</button>
              ))}
            </div>

            {/* Custom emoji / text input */}
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '8px' }}>
              <input
                type="text"
                placeholder={t(lang, 'orTypeEmoji') as string}
                maxLength={4}
                style={{ flex: 1, padding: '10px 12px', border: '2px solid #E5E7EB', borderRadius: '10px', fontSize: '18px', boxSizing: 'border-box' }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    const val = (e.target as HTMLInputElement).value.trim()
                    if (val) { setEditingCategory({ ...editingCategory, icon: val }); (e.target as HTMLInputElement).value = '' }
                  }
                }}
                onBlur={e => {
                  const val = e.target.value.trim()
                  if (val) { setEditingCategory({ ...editingCategory, icon: val }); e.target.value = '' }
                }}
              />
            </div>

            {/* Image upload */}
            <input ref={categoryFileRef} type="file" accept="image/*" style={{ display: 'none' }}
              onChange={e => { if (e.target.files?.[0]) handleImageUpload(e.target.files[0], 'category'); e.target.value = '' }} />
            <button onClick={() => categoryFileRef.current?.click()}
              style={{ padding: '8px 16px', background: '#EEF2FF', border: '2px dashed #667eea', borderRadius: '10px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', color: '#4338CA', width: '100%', WebkitTapHighlightColor: 'transparent' }}>
              {t(lang, 'uploadImage')}
            </button>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'colorLabel')}</label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {colorOptions.map(color => (
                <button key={color} onClick={() => setEditingCategory({ ...editingCategory, color })}
                  style={{
                    width: '44px', height: '44px', background: color,
                    border: editingCategory.color === color ? '3px solid #1F2937' : '2px solid transparent',
                    borderRadius: '10px', cursor: 'pointer', WebkitTapHighlightColor: 'transparent'
                  }} />
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'nameRequired')}</label>
            <input type="text" value={editingCategory.name || ''} onChange={e => setEditingCategory({ ...editingCategory, name: e.target.value })}
              style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '10px', fontSize: '16px', boxSizing: 'border-box' }}
              placeholder="e.g., Household Chores" />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'descriptionLabel')}</label>
            <textarea value={editingCategory.description || ''} onChange={e => setEditingCategory({ ...editingCategory, description: e.target.value })}
              style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '10px', fontSize: '16px', minHeight: '80px', boxSizing: 'border-box', resize: 'vertical' }}
              placeholder="Optional description..." />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
            <input type="checkbox" checked={editingCategory.isActive !== false} onChange={e => setEditingCategory({ ...editingCategory, isActive: e.target.checked })}
              style={{ width: '20px', height: '20px' }} />
            <span style={{ fontSize: '14px', fontWeight: '700' }}>{t(lang, 'activeLabel')}</span>
          </label>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: 'clamp(16px, 4vw, 24px)' }}>
          <button onClick={saveCategory}
            style={{ flex: 1, minHeight: '48px', padding: '12px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: '700', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}>
            {t(lang, 'save')}
          </button>
          <button onClick={() => { setShowCategoryModal(false); setEditingCategory(null) }}
            style={{ flex: 1, minHeight: '48px', padding: '12px', background: '#F3F4F6', color: '#374151', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: '700', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}>
            {t(lang, 'cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
