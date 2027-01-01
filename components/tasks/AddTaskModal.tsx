'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import { Activity, FamilyMember } from '@/components/tasks/shared'
import { ActivityPicker } from '@/components/tasks/ActivityPicker'

type Props = {
  setShowModal: React.Dispatch<React.SetStateAction<boolean>>
  lang: Lang
  handleAddTask: (e: React.FormEvent) => Promise<void>
  userIsManager: boolean
  activities: Activity[]
  setSelectedCategory: React.Dispatch<React.SetStateAction<string>>
  setSelectedActivityId: React.Dispatch<React.SetStateAction<string>>
  selectedCategory: string
  uniqueCategories: string[]
  selectedActivityId: string
  newTitle: string
  setNewTitle: React.Dispatch<React.SetStateAction<string>>
  newDesc: string
  setNewDesc: React.Dispatch<React.SetStateAction<string>>
  assignTo: string
  userId: string | undefined
  newPoints: string
  setNewPoints: React.Dispatch<React.SetStateAction<string>>
  members: FamilyMember[]
  setAssignTo: React.Dispatch<React.SetStateAction<string>>
  saving: boolean
}

export function AddTaskModal({ setShowModal, lang, handleAddTask, userIsManager, activities, setSelectedCategory, setSelectedActivityId, selectedCategory, uniqueCategories, selectedActivityId, newTitle, setNewTitle, newDesc, setNewDesc, assignTo, userId, newPoints, setNewPoints, members, setAssignTo, saving }: Props) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      zIndex: 1000
    }} onClick={e => { if (e.target === e.currentTarget) setShowModal(false) }}>
      <div style={{
        background: 'white', borderRadius: '24px 24px 0 0',
        width: '100%', maxWidth: '600px',
        boxShadow: '0 -8px 40px rgba(0,0,0,0.2)',
        display: 'flex', flexDirection: 'column',
        maxHeight: '92vh', overflow: 'hidden'
      }}>

        {/* Handle + title */}
        <div style={{ padding: '16px 20px 0', flexShrink: 0, textAlign: 'center' }}>
          <div style={{ width: '40px', height: '4px', background: '#E5E7EB', borderRadius: '999px', margin: '0 auto 14px' }} />
          <div style={{ fontSize: '18px', fontWeight: '900', color: '#1F2937', marginBottom: '16px' }}>
            {t(lang, 'newTaskTitle')}
          </div>
        </div>

        {/* Scrollable body */}
        <div style={{ overflowY: 'auto', padding: '0 20px', flex: 1 }}>
          <form onSubmit={handleAddTask} id="add-task-form">

            {/* ── Category + Activity picker (managers only) ── */}
            {userIsManager && activities.length > 0 && (
              <ActivityPicker
                lang={lang}
                setSelectedCategory={setSelectedCategory}
                setSelectedActivityId={setSelectedActivityId}
                selectedCategory={selectedCategory}
                uniqueCategories={uniqueCategories}
                activities={activities}
                selectedActivityId={selectedActivityId}
                newTitle={newTitle}
                setNewTitle={setNewTitle}
              />
            )}

            {/* ── Title ── */}
            <div style={{ marginBottom: '14px' }}>
              <label htmlFor="task-title-input" style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>
                {t(lang, 'taskTitleLabel')}
              </label>
              <input
                id="task-title-input"
                autoFocus
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder={lang === 'he' ? 'למשל: לסדר את החדר, לסיים שיעורי בית' : 'e.g. Clean room, Finish homework…'}
                required
                style={{
                  width: '100%', padding: '12px 14px', borderRadius: '12px',
                  border: '2px solid #E5E7EB', fontSize: '15px', outline: 'none',
                  boxSizing: 'border-box', fontFamily: 'inherit'
                }}
              />
            </div>

            {/* ── Description ── */}
            <div style={{ marginBottom: '14px' }}>
              <label htmlFor="task-desc-input" style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>
                {t(lang, 'taskDescriptionLabel')}
              </label>
              <textarea
                id="task-desc-input"
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                rows={2}
                style={{
                  width: '100%', padding: '12px 14px', borderRadius: '12px',
                  border: '2px solid #E5E7EB', fontSize: '15px', outline: 'none',
                  resize: 'none', boxSizing: 'border-box', fontFamily: 'inherit'
                }}
              />
            </div>

            {/* ── Custom points (managers, no activity selected) ── */}
            {userIsManager && !selectedActivityId && (assignTo !== userId || assignTo === '') && (
              <div style={{ marginBottom: '14px' }}>
                <label htmlFor="task-points-input" style={{ display: 'block', fontSize: '13px', fontWeight: '700', color: '#374151', marginBottom: '6px' }}>
                  ⭐ {lang === 'he' ? 'נקודות למשימה (אופציונלי)' : 'Task Points (optional)'}
                </label>
                <input
                  id="task-points-input"
                  type="number"
                  min={0}
                  max={10000}
                  value={newPoints}
                  onChange={e => setNewPoints(e.target.value)}
                  placeholder="0"
                  style={{
                    width: '100%', padding: '12px 14px', borderRadius: '12px',
                    border: '2px solid #fde68a', fontSize: '15px', outline: 'none',
                    boxSizing: 'border-box', fontFamily: 'inherit', background: '#fffbeb'
                  }}
                />
              </div>
            )}

            {/* ── Assign-to (managers) — pill buttons ── */}
            {userIsManager && members.length > 1 && (
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '12px', fontWeight: '700', color: '#6B7280', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {t(lang, 'taskAssignToLabel')}
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {members.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAssignTo(m.id)}
                      style={{
                        padding: '8px 16px', borderRadius: '20px',
                        border: `2px solid ${assignTo === m.id ? '#667eea' : '#E5E7EB'}`,
                        background: assignTo === m.id ? 'linear-gradient(135deg, #667eea, #764ba2)' : '#F9FAFB',
                        color: assignTo === m.id ? 'white' : '#374151',
                        fontSize: '13px', fontWeight: '700',
                        cursor: 'pointer', WebkitTapHighlightColor: 'transparent'
                      }}
                    >
                      {m.name || t(lang, 'unnamed')}{m.id === userId ? ` (${t(lang, 'taskAssignSelf')})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

          </form>
        </div>

        {/* Fixed footer buttons */}
        <div style={{
          padding: '14px 20px 40px', display: 'flex', gap: '10px',
          flexShrink: 0, borderTop: '1px solid #F3F4F6'
        }}>
          <button type="button" onClick={() => setShowModal(false)} style={{
            flex: 1, padding: '13px', borderRadius: '12px',
            border: '2px solid #E5E7EB', background: 'white',
            fontSize: '15px', fontWeight: '700', cursor: 'pointer', color: '#374151',
            WebkitTapHighlightColor: 'transparent'
          }}>
            {t(lang, 'cancel')}
          </button>
          <button type="submit" form="add-task-form" disabled={saving} style={{
            flex: 2, padding: '13px',
            background: saving ? '#E5E7EB' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: saving ? '#9CA3AF' : 'white',
            border: 'none', borderRadius: '12px',
            fontSize: '15px', fontWeight: '700',
            cursor: saving ? 'not-allowed' : 'pointer',
            WebkitTapHighlightColor: 'transparent'
          }}>
            {saving ? t(lang, 'savingTask') : t(lang, 'saveTask')}
          </button>
        </div>

      </div>
    </div>
  )
}
