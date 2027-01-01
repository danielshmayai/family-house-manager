'use client'
import React from 'react'
import IconDisplay, { isImageIcon } from '@/components/IconDisplay'
import { t, type Lang } from '@/lib/i18n'
import { Activity } from '@/components/admin/shared'

type Props = {
  editingActivity: Partial<Activity>
  lang: Lang
  setEditingActivity: React.Dispatch<React.SetStateAction<Partial<Activity> | null>>
  iconOptions: string[]
  activityFileRef: React.RefObject<HTMLInputElement | null>
  handleImageUpload: (file: File, target: "category" | "activity") => Promise<void>
  saveActivity: () => Promise<void>
  setShowActivityModal: React.Dispatch<React.SetStateAction<boolean>>
}

export function ActivityModal({ editingActivity, lang, setEditingActivity, iconOptions, activityFileRef, handleImageUpload, saveActivity, setShowActivityModal }: Props) {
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
        <h2 style={{ margin: '0 0 24px', fontSize: 'clamp(18px, 4.5vw, 24px)', fontWeight: '800' }}>
          {editingActivity.id ? t(lang, 'editActivity') : t(lang, 'newActivityModal')}
        </h2>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'iconLabel')}</label>

            {/* Current icon preview */}
            {editingActivity.icon && (
              <div style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ padding: '8px', background: '#F3F4F6', borderRadius: '10px', border: '2px solid #667eea' }}>
                  <IconDisplay icon={editingActivity.icon} fallback="✓" size={32} />
                </div>
                {isImageIcon(editingActivity.icon) && (
                  <button onClick={() => setEditingActivity({ ...editingActivity, icon: '✓' })}
                    style={{ padding: '6px 12px', background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: '8px', fontSize: '12px', fontWeight: '700', cursor: 'pointer', color: '#991B1B' }}>
                    {t(lang, 'removeImage')}
                  </button>
                )}
              </div>
            )}

            {/* Preset emoji grid */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
              {iconOptions.map(icon => (
                <button key={icon} onClick={() => setEditingActivity({ ...editingActivity, icon })}
                  style={{
                    padding: '8px', minHeight: '44px', minWidth: '44px', fontSize: '20px',
                    background: editingActivity.icon === icon ? '#E0E7FF' : '#F3F4F6',
                    border: editingActivity.icon === icon ? '2px solid #667eea' : '1px solid #E5E7EB',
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
                    if (val) { setEditingActivity({ ...editingActivity, icon: val }); (e.target as HTMLInputElement).value = '' }
                  }
                }}
                onBlur={e => {
                  const val = e.target.value.trim()
                  if (val) { setEditingActivity({ ...editingActivity, icon: val }); e.target.value = '' }
                }}
              />
            </div>

            {/* Image upload */}
            <input ref={activityFileRef} type="file" accept="image/*" style={{ display: 'none' }}
              onChange={e => { if (e.target.files?.[0]) handleImageUpload(e.target.files[0], 'activity'); e.target.value = '' }} />
            <button onClick={() => activityFileRef.current?.click()}
              style={{ padding: '8px 16px', background: '#EEF2FF', border: '2px dashed #667eea', borderRadius: '10px', fontSize: '13px', fontWeight: '700', cursor: 'pointer', color: '#4338CA', width: '100%', WebkitTapHighlightColor: 'transparent' }}>
              {t(lang, 'uploadImage')}
            </button>
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'nameRequired')}</label>
            <input type="text" value={editingActivity.name || ''} onChange={e => setEditingActivity({ ...editingActivity, name: e.target.value })}
              style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '10px', fontSize: '16px', boxSizing: 'border-box' }}
              placeholder="e.g., Wash dishes" />
          </div>

          <div>
            <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'descriptionLabel')}</label>
            <textarea value={editingActivity.description || ''} onChange={e => setEditingActivity({ ...editingActivity, description: e.target.value })}
              style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '10px', fontSize: '16px', minHeight: '60px', boxSizing: 'border-box', resize: 'vertical' }}
              placeholder="Optional description..." />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'pointsLabel2')}</label>
              <input type="number" value={editingActivity.defaultPoints || 10} onChange={e => setEditingActivity({ ...editingActivity, defaultPoints: Number(e.target.value) })}
                style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '10px', fontSize: '16px', boxSizing: 'border-box' }}
                min={1} max={1000} />
            </div>

            <div>
              <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px', fontWeight: '700' }}>{t(lang, 'frequencyLabel')}</label>
              <select value={editingActivity.frequency || 'DAILY'} onChange={e => setEditingActivity({ ...editingActivity, frequency: e.target.value })}
                style={{ width: '100%', padding: '12px', border: '2px solid #E5E7EB', borderRadius: '10px', fontSize: '16px', boxSizing: 'border-box' }}>
                <option value="DAILY">{t(lang, 'freqDaily')}</option>
                <option value="WEEKLY">{t(lang, 'freqWeekly')}</option>
                <option value="MONTHLY">{t(lang, 'freqMonthly')}</option>
                <option value="ANYTIME">{t(lang, 'freqAnytime')}</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { key: 'isActive', label: t(lang, 'activeLabel') as string },
              { key: 'requiresNote', label: t(lang, 'requiresNote') as string },
              { key: 'requiresPhoto', label: t(lang, 'requiresPhoto') as string },
              { key: 'requiresApproval', label: t(lang, 'requiresApproval') as string }
            ].map(({ key, label }) => (
              <label key={key} style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                <input type="checkbox"
                  checked={key === 'isActive' ? editingActivity.isActive !== false : !!(editingActivity as any)[key]}
                  onChange={e => setEditingActivity({ ...editingActivity, [key]: e.target.checked })}
                  style={{ width: '20px', height: '20px' }} />
                <span style={{ fontSize: '14px', fontWeight: '600' }}>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
          <button onClick={saveActivity}
            style={{ flex: 1, minHeight: '48px', padding: '12px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: '700', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}>
            {t(lang, 'saveActivity')}
          </button>
          <button onClick={() => { setShowActivityModal(false); setEditingActivity(null) }}
            style={{ flex: 1, minHeight: '48px', padding: '12px', background: '#F3F4F6', color: '#374151', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: '700', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}>
            {t(lang, 'cancel')}
          </button>
        </div>
      </div>
    </div>
  )
}
