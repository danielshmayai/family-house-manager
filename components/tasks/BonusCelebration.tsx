'use client'
import { t, type Lang } from '@/lib/i18n'
import { Star, BONUS_POINTS } from '@/components/tasks/shared'

type Props = {
  stars: Star[]
  lang: Lang
}

export function BonusCelebration({ stars, lang }: Props) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999, pointerEvents: 'none',
      animation: 'bonusFade 3.8s ease forwards'
    }}>
      {/* Stars */}
      {stars.map(star => (
        <div key={star.id} style={{
          position: 'absolute',
          bottom: '10%',
          left: `${star.x}%`,
          fontSize: `${star.size}px`,
          animation: `starFly 2.2s ease-out ${star.delay}ms forwards`,
          color: star.color,
          willChange: 'transform, opacity'
        }}>⭐</div>
      ))}
      {/* Bonus card */}
      <div style={{
        position: 'absolute', top: '30%', left: '50%',
        transform: 'translateX(-50%)',
        background: 'linear-gradient(135deg, #FFF7ED, #FFFBEB)',
        border: '3px solid #F59E0B',
        borderRadius: '24px',
        padding: '28px 40px',
        textAlign: 'center',
        boxShadow: '0 20px 60px rgba(245,158,11,0.4)',
        animation: 'bonusPop 0.5s cubic-bezier(0.34,1.56,0.64,1) forwards',
        minWidth: '240px'
      }}>
        <div style={{ fontSize: '48px', marginBottom: '8px' }}>🏆</div>
        <div style={{ fontSize: '22px', fontWeight: '900', color: '#92400E', marginBottom: '6px' }}>
          {t(lang, 'bonusTitle')}
        </div>
        <div style={{ fontSize: '32px', fontWeight: '900', color: '#F59E0B', marginBottom: '4px' }}>
          +{BONUS_POINTS} ⭐
        </div>
        <div style={{ fontSize: '14px', color: '#78350F', fontWeight: '600' }}>
          {t(lang, 'bonusMsg')(BONUS_POINTS)}
        </div>
      </div>
    </div>
  )
}
