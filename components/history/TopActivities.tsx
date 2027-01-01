'use client'
import React from 'react'
import IconDisplay from '@/components/IconDisplay'
import { TopActivity, ViewTab } from '@/components/history/shared'

type Props = {
  topActivities: TopActivity[]
  setFilterActivity: React.Dispatch<React.SetStateAction<string>>
  setViewTab: React.Dispatch<React.SetStateAction<ViewTab>>
  isHe: boolean
}

export function TopActivities({ topActivities, setFilterActivity, setViewTab, isHe }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {topActivities.map((ta, i) => (
        <div key={ta.activityId || i}
          onClick={() => { if (ta.activityId) { setFilterActivity(ta.activityId); setViewTab('timeline') } }}
          style={{
            background: 'white', borderRadius: '16px',
            border: '2px solid #E5E7EB', padding: 'clamp(14px, 3vw, 18px)',
            display: 'flex', alignItems: 'center', gap: '14px',
            cursor: ta.activityId ? 'pointer' : 'default',
            transition: 'all 0.2s',
          }}
          onMouseEnter={e => { if (ta.activityId) { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 6px 20px rgba(0,0,0,0.08)' } }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none' }}
        >
          {/* Icon */}
          <div style={{
            width: '44px', height: '44px', borderRadius: '14px',
            background: ta.activity?.category?.color
              ? `${ta.activity.category.color}20`
              : '#EDE9FE',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '22px', flexShrink: 0,
          }}>
            {ta.activity?.icon ? (
              <IconDisplay icon={ta.activity.icon} size={24} />
            ) : '⭐'}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 'clamp(14px, 3.5vw, 16px)', fontWeight: '800', color: '#1F2937' }}>
              {ta.activity?.name || '?'}
            </div>
            <div style={{ fontSize: '12px', color: '#9CA3AF', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px' }}>
              {ta.activity?.category?.icon && <IconDisplay icon={ta.activity.category.icon} size={13} />} {ta.activity?.category?.name}
            </div>
          </div>

          {/* Count badge */}
          <div style={{ textAlign: 'center', flexShrink: 0 }}>
            <div style={{
              fontSize: 'clamp(18px, 4.5vw, 24px)', fontWeight: '900',
              color: '#1F2937', lineHeight: 1,
            }}>
              {ta.count}
            </div>
            <div style={{ fontSize: '10px', color: '#9CA3AF', fontWeight: '600' }}>
              {isHe ? 'פעמים' : 'times'}
            </div>
          </div>

          {/* Points */}
          <div style={{
            background: '#EDE9FE', color: '#7C3AED',
            padding: '4px 10px', borderRadius: '8px',
            fontSize: '12px', fontWeight: '800', flexShrink: 0,
          }}>
            {ta.totalPoints} ⭐
          </div>
        </div>
      ))}
    </div>
  )
}
