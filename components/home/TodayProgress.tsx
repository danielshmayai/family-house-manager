'use client'
import { t, type Lang } from '@/lib/i18n'
import { Category } from '@/components/home/shared'

type Props = {
  completedToday: number
  totalAvailable: number
  lang: Lang
  progressPct: number
  categories: Category[]
  totalPointsToday: number
}

export function TodayProgress({ completedToday, totalAvailable, lang, progressPct, categories, totalPointsToday }: Props) {
  return (
    <div style={{
      maxWidth: '800px',
      margin: 'clamp(-20px, -4vw, -24px) auto clamp(16px, 4vw, 24px)',
      padding: '0 clamp(12px, 3vw, 20px)'
    }}>
      <div style={{
        background: 'white', borderRadius: '20px',
        padding: 'clamp(16px, 4vw, 20px)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
      }}>
        {/* Top row: progress label + categories pill */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div>
            <div style={{ fontSize: 'clamp(22px, 5.5vw, 28px)', fontWeight: '800', color: '#1F2937', lineHeight: 1 }}>
              {completedToday}
              <span style={{ fontSize: 'clamp(13px, 3vw, 15px)', color: '#9CA3AF', fontWeight: '600' }}>
                {' '}/ {totalAvailable} {t(lang, 'doneToday')}
              </span>
            </div>
            <div style={{ fontSize: 'clamp(11px, 2.5vw, 13px)', color: '#6B7280', marginTop: '4px' }}>
              {progressPct === 100 ? '🏆 ' + t(lang, 'allDoneHere') : t(lang, 'earnPointsToday')}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
            <div style={{ background: '#F3F4F6', borderRadius: '20px', padding: '4px 12px', fontSize: '12px', fontWeight: '700', color: '#6B7280' }}>
              {categories.length} {t(lang, 'categories')}
            </div>
            <div style={{ fontWeight: '800', color: '#667eea', fontSize: 'clamp(16px, 4vw, 18px)' }}>
              {totalPointsToday} ⭐
            </div>
          </div>
        </div>
        {/* Progress bar */}
        <div style={{ background: '#F3F4F6', borderRadius: '99px', height: '10px', overflow: 'hidden' }}>
          <div style={{
            height: '100%', borderRadius: '99px',
            background: progressPct === 100
              ? 'linear-gradient(90deg, #10B981, #059669)'
              : 'linear-gradient(90deg, #667eea, #764ba2)',
            width: `${progressPct}%`,
            transition: 'width 0.5s ease'
          }} />
        </div>
      </div>
    </div>
  )
}
