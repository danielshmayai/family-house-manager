'use client'
import React from 'react'
import { isImageIcon } from '@/components/IconDisplay'
import Button from '@/components/ui/Button'
import { Member, CategoryOption, ActivityOption, selectStyle } from '@/components/history/shared'

type Props = {
  isHe: boolean
  filterUser: string
  setFilterUser: React.Dispatch<React.SetStateAction<string>>
  members: Member[]
  filterCategory: string
  setFilterCategory: React.Dispatch<React.SetStateAction<string>>
  setFilterActivity: React.Dispatch<React.SetStateAction<string>>
  categories: CategoryOption[]
  filterActivity: string
  filteredActivities: ActivityOption[]
  activeFilterCount: number
  setShowFilterSheet: React.Dispatch<React.SetStateAction<boolean>>
}

export function HistoryFilters({ isHe, filterUser, setFilterUser, members, filterCategory, setFilterCategory, setFilterActivity, categories, filterActivity, filteredActivities, activeFilterCount, setShowFilterSheet }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <label style={{ fontSize: '12px', color: '#6B7280', fontWeight: 600, display: 'block', marginBottom: 4 }}>
          {isHe ? 'משתמש' : 'User'}
        </label>
        <select value={filterUser} onChange={e => setFilterUser(e.target.value)} style={selectStyle}>
          <option value="">{isHe ? '👤 כל המשתמשים' : '👤 All users'}</option>
          {members.map(m => (
            <option key={m.id} value={m.id}>{m.name || m.email}</option>
          ))}
        </select>
      </div>
      <div>
        <label style={{ fontSize: '12px', color: '#6B7280', fontWeight: 600, display: 'block', marginBottom: 4 }}>
          {isHe ? 'קטגוריה' : 'Category'}
        </label>
        <select value={filterCategory} onChange={e => { setFilterCategory(e.target.value); setFilterActivity('') }} style={selectStyle}>
          <option value="">{isHe ? '📁 כל הקטגוריות' : '📁 All categories'}</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{isImageIcon(c.icon) ? '📁' : (c.icon || '📁')} {c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label style={{ fontSize: '12px', color: '#6B7280', fontWeight: 600, display: 'block', marginBottom: 4 }}>
          {isHe ? 'פעילות' : 'Activity'}
        </label>
        <select value={filterActivity} onChange={e => setFilterActivity(e.target.value)} style={selectStyle}>
          <option value="">{isHe ? '⭐ כל הפעילויות' : '⭐ All activities'}</option>
          {filteredActivities.map(a => (
            <option key={a.id} value={a.id}>{isImageIcon(a.icon) ? '⭐' : (a.icon || '⭐')} {a.name}</option>
          ))}
        </select>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        {activeFilterCount > 0 && (
          <Button variant="secondary" onClick={() => { setFilterUser(''); setFilterCategory(''); setFilterActivity('') }} style={{ flex: 1 }}>
            {isHe ? 'נקה סינון' : 'Clear filters'}
          </Button>
        )}
        <Button onClick={() => setShowFilterSheet(false)} style={{ flex: 1 }}>
          {isHe ? 'סגור' : 'Done'}
        </Button>
      </div>
    </div>
  )
}
