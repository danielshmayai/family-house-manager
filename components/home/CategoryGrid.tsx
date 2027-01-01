'use client'
import type { Lang } from '@/lib/i18n'
import React from 'react'
import IconDisplay from '@/components/IconDisplay'
import { Category, EventItem } from '@/components/home/shared'

type Props = {
  categories: Category[]
  events: EventItem[]
  setSelectedCategory: React.Dispatch<React.SetStateAction<Category | null>>
  lang: Lang
}

export function CategoryGrid({ categories, events, setSelectedCategory, lang }: Props) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'clamp(10px, 2.5vw, 14px)' }}>
      {categories.map(cat => {
        const acts = cat.activities?.filter(a => a.isActive) || []
        const done = acts.filter(a => events.some(e => e.activityId === a.id)).length
        const total = acts.length
        const pct = total > 0 ? Math.round((done / total) * 100) : 0
        const allDone = total > 0 && done === total
        const catColor = cat.color || '#667eea'
        return (
          <button key={cat.id} onClick={() => setSelectedCategory(cat)}
            style={{
              background: allDone ? 'linear-gradient(135deg, #ECFDF5, #D1FAE5)' : 'white',
              border: allDone ? '2px solid #10B981' : '2px solid #E5E7EB',
              borderRadius: '18px',
              padding: 'clamp(14px, 3.5vw, 18px)',
              cursor: 'pointer', textAlign: lang === 'he' ? 'right' : 'left',
              transition: 'all 0.15s',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              WebkitTapHighlightColor: 'transparent',
              display: 'flex', flexDirection: 'column', gap: '10px'
            }}>
            {/* Icon circle */}
            <div style={{
              width: '48px', height: '48px', borderRadius: '50%',
              background: allDone ? '#D1FAE5' : catColor + '20',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '24px', flexShrink: 0
            }}>
              <IconDisplay icon={cat.icon} fallback="📌" size={26} />
            </div>
            {/* Name */}
            <div style={{ fontWeight: '700', fontSize: 'clamp(13px, 3.5vw, 15px)', color: allDone ? '#065F46' : '#1F2937', lineHeight: 1.2 }}>
              {cat.name}
            </div>
            {/* Progress */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                <span style={{ fontSize: '11px', color: '#9CA3AF', fontWeight: '600' }}>
                  {done}/{total}
                </span>
                <span style={{ fontSize: '11px', fontWeight: '700', color: allDone ? '#10B981' : catColor }}>
                  {pct}%
                </span>
              </div>
              <div style={{ background: '#F3F4F6', borderRadius: '99px', height: '5px', overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: '99px',
                  background: allDone ? '#10B981' : catColor,
                  width: `${pct}%`, transition: 'width 0.4s ease'
                }} />
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
