'use client'
import { t, type Lang } from '@/lib/i18n'
import { BONUS_POINTS } from '@/components/tasks/shared'

type Props = {
  allManagerDone: boolean
  lang: Lang
  managerDone: number
  managerTotal: number
  progress: number
}

export function FamilyProgress({ allManagerDone, lang, managerDone, managerTotal, progress }: Props) {
  return (
    <div style={{
      background: allManagerDone
        ? 'linear-gradient(135deg, #D1FAE5, #A7F3D0)'
        : 'white',
      borderRadius: '18px',
      padding: '18px 20px',
      marginBottom: '24px',
      border: allManagerDone ? '2px solid #10B981' : '2px solid #E5E7EB',
      boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
      transition: 'all 0.4s ease'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
        <div style={{ fontSize: '13px', fontWeight: '800', color: allManagerDone ? '#065F46' : '#374151' }}>
          {allManagerDone ? t(lang, 'allTasksDone') : t(lang, 'myTasksManagerSection')}
        </div>
        <div style={{ fontSize: '13px', fontWeight: '800', color: allManagerDone ? '#059669' : '#667eea' }}>
          {t(lang, 'progressLabel')(managerDone, managerTotal)}
        </div>
      </div>
      {/* Track */}
      <div style={{
        background: allManagerDone ? 'rgba(16,185,129,0.2)' : '#F3F4F6',
        borderRadius: '999px', height: '12px', overflow: 'hidden'
      }}>
        <div style={{
          width: `${progress}%`,
          height: '100%',
          background: allManagerDone
            ? 'linear-gradient(90deg, #10B981, #059669)'
            : 'linear-gradient(90deg, #667eea, #764ba2)',
          borderRadius: '999px',
          transition: 'width 0.5s cubic-bezier(0.4,0,0.2,1)',
          animation: !allManagerDone && progress > 0 ? 'progressGlow 2s ease infinite' : 'none'
        }} />
      </div>
      {allManagerDone && (
        <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '13px', color: '#059669', fontWeight: '700' }}>
          🎉 {t(lang, 'bonusMsg')(BONUS_POINTS)}
        </div>
      )}
    </div>
  )
}
