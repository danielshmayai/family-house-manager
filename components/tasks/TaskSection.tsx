'use client'
import { t } from '@/lib/i18n'
import { TaskSectionProps } from './shared'

export function TaskSection({
  title, tasks, emptyMsg,
  sessionUserId, userIsManager,
  toggling, deleting,
  onToggle, onDelete,
  accentColor
}: TaskSectionProps) {
  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px'
      }}>
        <h2 style={{ margin: 0, fontSize: 'clamp(15px, 3.5vw, 17px)', fontWeight: '800', color: '#1F2937' }}>
          {title}
        </h2>
        <span style={{
          background: accentColor + '1A',
          color: accentColor,
          fontWeight: '800', fontSize: '12px',
          padding: '2px 10px', borderRadius: '999px'
        }}>
          {tasks.filter(t => t.isCompleted).length}/{tasks.length}
        </span>
      </div>

      {tasks.length === 0 && (
        <div style={{
          background: '#F9FAFB', borderRadius: '16px', padding: '28px 20px',
          textAlign: 'center', border: '2px dashed #E5E7EB'
        }}>
          <div style={{ fontSize: '32px', marginBottom: '8px' }}>📭</div>
          <div style={{ fontSize: '14px', color: '#9CA3AF', fontWeight: '600' }}>{emptyMsg}</div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {tasks.map(task => {
          const isSelf = task.assignedById === task.assignedToId
          const canDelete = userIsManager || task.assignedToId === sessionUserId
          const activityIcon = task.activity?.icon || '📋'

          return (
            <div key={task.id} style={{
              background: task.isCompleted
                ? 'linear-gradient(135deg, #F0FDF4, #DCFCE7)'
                : 'white',
              border: `2px solid ${task.isCompleted ? '#86EFAC' : '#E5E7EB'}`,
              borderRadius: '16px',
              padding: 'clamp(12px, 3vw, 16px)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              transition: 'all 0.3s ease',
              opacity: deleting === task.id ? 0.4 : 1
            }}>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                {/* Toggle checkbox - first in DOM = rightmost in RTL */}
                <button
                  onClick={() => onToggle(task)}
                  disabled={!!toggling}
                  style={{
                    flexShrink: 0,
                    width: '28px', height: '28px',
                    borderRadius: '8px',
                    border: `2.5px solid ${task.isCompleted ? '#10B981' : accentColor}`,
                    background: task.isCompleted ? '#10B981' : 'transparent',
                    cursor: toggling ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '16px', color: 'white',
                    transition: 'all 0.2s ease',
                    WebkitTapHighlightColor: 'transparent'
                  }}
                >
                  {toggling === task.id ? '⏳' : task.isCompleted ? '✓' : ''}
                </button>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                    <div style={{
                      flex: 1,
                      fontSize: 'clamp(14px, 3.5vw, 15px)',
                      fontWeight: '700',
                      color: task.isCompleted ? '#6B7280' : '#1F2937',
                      textDecoration: task.isCompleted ? 'line-through' : 'none',
                      wordBreak: 'break-word'
                    }}>
                      {task.title}
                    </div>
                    {/* Cancel/delete button - small, inside content */}
                    {canDelete && (
                      <button
                        onClick={() => onDelete(task)}
                        disabled={!!deleting}
                        aria-label={isSelf ? 'Delete task' : 'Cancel assignment'}
                        style={{
                          flexShrink: 0,
                          background: 'var(--color-danger-bg)', border: 'none',
                          borderRadius: '6px',
                          cursor: deleting ? 'not-allowed' : 'pointer',
                          fontSize: '13px', color: 'var(--color-danger)',
                          padding: '4px 8px', minWidth: '44px', minHeight: '44px',
                          WebkitTapHighlightColor: 'transparent',
                          lineHeight: 1
                        }}
                        title={isSelf ? 'Delete' : 'Cancel assignment'}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {task.description && (
                    <div style={{
                      fontSize: '13px', color: '#9CA3AF', marginTop: '3px',
                      textDecoration: task.isCompleted ? 'line-through' : 'none'
                    }}>
                      {task.description}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                    {!isSelf && (
                      <span style={{
                        fontSize: '11px', fontWeight: '700',
                        background: accentColor + '1A', color: accentColor,
                        padding: '2px 8px', borderRadius: '999px'
                      }}>
                        👤 {task.assignedBy.name || '?'}
                      </span>
                    )}
                    {task.activity && (
                      <span style={{
                        fontSize: '11px', fontWeight: '700',
                        background: '#FEF3C7', color: '#92400E',
                        padding: '2px 8px', borderRadius: '999px'
                      }}>
                        {task.activity.icon || '⚡'} {task.activity.name}
                      </span>
                    )}
                    {!task.activity && task.points && task.points > 0 && (
                      <span style={{
                        fontSize: '11px', fontWeight: '700',
                        background: '#FEF3C7', color: '#B45309',
                        padding: '2px 8px', borderRadius: '999px'
                      }}>
                        ⭐ {task.points}
                      </span>
                    )}
                    {task.isCompleted && task.completedAt && (
                      <span style={{ fontSize: '11px', color: '#10B981', fontWeight: '700' }}>
                        ✓ {new Date(task.completedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>

                {/* Activity icon - last in DOM = leftmost in RTL */}
                <div style={{
                  flexShrink: 0,
                  fontSize: '22px',
                  lineHeight: 1,
                  marginTop: '2px',
                  opacity: task.isCompleted ? 0.5 : 1
                }}>
                  {activityIcon}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
