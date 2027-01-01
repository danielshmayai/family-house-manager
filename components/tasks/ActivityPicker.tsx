'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { Activity } from '@/components/tasks/shared'

type Props = {
  lang: Lang
  setSelectedCategory: React.Dispatch<React.SetStateAction<string>>
  setSelectedActivityId: React.Dispatch<React.SetStateAction<string>>
  selectedCategory: string
  uniqueCategories: string[]
  activities: Activity[]
  selectedActivityId: string
  newTitle: string
  setNewTitle: React.Dispatch<React.SetStateAction<string>>
}

export function ActivityPicker({ lang, setSelectedCategory, setSelectedActivityId, selectedCategory, uniqueCategories, activities, selectedActivityId, newTitle, setNewTitle }: Props) {
  return (
    <div style={{ marginBottom: '18px' }}>

      {/* Section label */}
      <div style={{ fontSize: '12px', fontWeight: '700', color: '#6B7280', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        {t(lang, 'taskFromActivityLabel')}
      </div>

      {/* Category pills — horizontal scroll */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', WebkitOverflowScrolling: 'touch' as any }}>
        {/* "No activity" pill */}
        <button
          type="button"
          onClick={() => { setSelectedCategory(''); setSelectedActivityId('') }}
          style={{
            flexShrink: 0, padding: '8px 16px', borderRadius: '20px',
            border: `2px solid ${!selectedCategory ? '#667eea' : '#E5E7EB'}`,
            background: !selectedCategory ? 'linear-gradient(135deg, #667eea, #764ba2)' : '#F9FAFB',
            color: !selectedCategory ? 'white' : '#6B7280',
            fontSize: '13px', fontWeight: '700',
            cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
            whiteSpace: 'nowrap'
          }}
        >
          {t(lang, 'taskActivityNone')}
        </button>

        {/* Category buttons */}
        {uniqueCategories.map(cat => (
          <button
            key={cat}
            type="button"
            onClick={() => { setSelectedCategory(cat); setSelectedActivityId('') }}
            style={{
              flexShrink: 0, padding: '8px 16px', borderRadius: '20px',
              border: `2px solid ${selectedCategory === cat ? '#667eea' : '#E5E7EB'}`,
              background: selectedCategory === cat ? 'linear-gradient(135deg, #667eea, #764ba2)' : '#F9FAFB',
              color: selectedCategory === cat ? 'white' : '#374151',
              fontSize: '13px', fontWeight: '700',
              cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
              whiteSpace: 'nowrap'
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Activity cards grid */}
      {selectedCategory && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))',
          gap: '8px',
          marginTop: '10px'
        }}>
          {activities.filter(a => a.category.name === selectedCategory).map(a => {
            const isSelected = selectedActivityId === a.id
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  const picking = isSelected ? '' : a.id
                  setSelectedActivityId(picking)
                  if (picking && !newTitle.trim()) setNewTitle(a.name)
                }}
                style={{
                  padding: '12px 6px',
                  borderRadius: '14px',
                  border: `2px solid ${isSelected ? '#667eea' : '#E5E7EB'}`,
                  background: isSelected ? 'linear-gradient(135deg, #EEF2FF, #F5F3FF)' : 'white',
                  boxShadow: isSelected ? '0 0 0 3px rgba(102,126,234,0.2)' : 'none',
                  cursor: 'pointer',
                  textAlign: 'center',
                  WebkitTapHighlightColor: 'transparent',
                  transition: 'all 0.15s ease'
                }}
              >
                <div style={{ fontSize: '26px', lineHeight: 1, marginBottom: '6px' }}>{a.icon || '⚡'}</div>
                <div style={{ fontSize: '11px', fontWeight: '700', color: isSelected ? '#4338CA' : '#374151', lineHeight: 1.2 }}>
                  {a.name}
                </div>
                <div style={{ fontSize: '10px', color: '#9CA3AF', marginTop: '3px' }}>+{a.defaultPoints}⭐</div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
