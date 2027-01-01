'use client'
import IconDisplay from '@/components/IconDisplay'
import { t, type Lang } from '@/lib/i18n'
import { frequencyLabel } from '@/lib/i18n'
import { Category, Activity } from '@/components/admin/shared'

type Props = {
  category: Category
  lang: Lang
  openCategoryModal: (category?: Category) => void
  deleteCategory: (id: string) => Promise<void>
  openActivityModal: (categoryId: string, activity?: Activity) => void
  deleteActivity: (id: string) => Promise<void>
}

export function CategoryCard({ category, lang, openCategoryModal, deleteCategory, openActivityModal, deleteActivity }: Props) {
  return (
    <div
      style={{
        background: 'white',
        border: `2px solid ${category.color || '#E5E7EB'}`,
        borderRadius: '16px',
        padding: 'clamp(12px, 3vw, 20px)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
        opacity: category.isActive ? 1 : 0.6
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 2vw, 12px)', flex: 1, minWidth: 0 }}>
          <IconDisplay icon={category.icon} fallback="📌" size={32} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3 style={{ margin: 0, fontSize: 'clamp(16px, 4vw, 20px)', fontWeight: '700', wordBreak: 'break-word' }}>{category.name}</h3>
            {category.description && (
              <p style={{ margin: '4px 0 0', fontSize: 'clamp(12px, 3vw, 14px)', color: '#666', wordBreak: 'break-word' }}>{category.description}</p>
            )}
            {!category.isActive && (
              <span style={{ fontSize: '11px', color: '#9CA3AF', fontWeight: '600' }}>{t(lang, 'inactive')}</span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
          <button
            onClick={() => openCategoryModal(category)}
            aria-label={t(lang, 'edit')}
            style={{ padding: '8px 12px', minHeight: '44px', minWidth: '44px', background: '#F3F4F6', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: 'clamp(12px, 3vw, 14px)', WebkitTapHighlightColor: 'transparent' }}
          >
            ✏️
          </button>
          <button
            onClick={() => deleteCategory(category.id)}
            aria-label={t(lang, 'remove')}
            style={{ padding: '8px 12px', minHeight: '44px', minWidth: '44px', background: '#FEE2E2', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: 'clamp(12px, 3vw, 14px)', WebkitTapHighlightColor: 'transparent' }}
          >
            🗑️
          </button>
        </div>
      </div>

      <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #E5E7EB' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h4 style={{ margin: 0, fontSize: 'clamp(12px, 3vw, 14px)', fontWeight: '600', color: '#666' }}>
            {t(lang, 'activitiesCount2')(category.activities?.length || 0)}
          </h4>
          <button
            onClick={() => openActivityModal(category.id)}
            style={{
              padding: '8px 12px',
              minHeight: '44px',
              background: category.color || '#667eea',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: 'clamp(11px, 2.5vw, 12px)',
              cursor: 'pointer',
              fontWeight: '700',
              WebkitTapHighlightColor: 'transparent'
            }}
          >
            {t(lang, 'addActivity')}
          </button>
        </div>

        {category.activities && category.activities.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {category.activities.map(activity => (
              <div
                key={activity.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: 'clamp(8px, 2vw, 10px)',
                  background: activity.isActive ? '#F9FAFB' : '#F3F4F6',
                  borderRadius: '8px',
                  border: '1px solid #E5E7EB',
                  gap: '8px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                  <IconDisplay icon={activity.icon} fallback="✓" size={18} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 'clamp(13px, 3.5vw, 14px)', fontWeight: '600', wordBreak: 'break-word' }}>{activity.name}</div>
                    <div style={{ fontSize: 'clamp(11px, 2.5vw, 12px)', color: '#666' }}>
                      ⭐ {activity.defaultPoints} {t(lang, 'pointsUnit')} · {frequencyLabel(lang, activity.frequency)}
                      {!activity.isActive && ` · ${t(lang, 'inactive')}`}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                  <button
                    onClick={() => openActivityModal(category.id, activity)}
                    aria-label={t(lang, 'edit')}
                    style={{ padding: '8px', minHeight: '44px', minWidth: '44px', background: 'white', border: '1px solid #E5E7EB', borderRadius: '6px', cursor: 'pointer', fontSize: 'clamp(11px, 2.5vw, 12px)', WebkitTapHighlightColor: 'transparent' }}
                  >
                    ✏️
                  </button>
                  <button
                    onClick={() => deleteActivity(activity.id)}
                    aria-label={t(lang, 'remove')}
                    style={{ padding: '8px', minHeight: '44px', minWidth: '44px', background: '#FEE2E2', border: '1px solid #FCA5A5', borderRadius: '6px', cursor: 'pointer', fontSize: 'clamp(11px, 2.5vw, 12px)', WebkitTapHighlightColor: 'transparent' }}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '20px', color: '#999', fontSize: '14px' }}>
            {t(lang, 'noActivitiesInCat')}
          </div>
        )}
      </div>
    </div>
  )
}
