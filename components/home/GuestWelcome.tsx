'use client'
import { t, type Lang } from '@/lib/i18n'

type Props = {
  lang: Lang
}

export function GuestWelcome({ lang }: Props) {
  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: 'clamp(20px, 5vw, 32px) clamp(16px, 4vw, 24px)' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(240px, 100%), 1fr))', gap: '16px', marginBottom: '24px' }}>
        {[
          { emoji: '⭐', titleKey: 'featureEarnTitle' as const, descKey: 'featureEarnDesc' as const },
          { emoji: '🏆', titleKey: 'featureCompeteTitle' as const, descKey: 'featureCompeteDesc' as const },
          { emoji: '👨‍👩‍👧‍👦', titleKey: 'featureFamilyTitle' as const, descKey: 'featureFamilyDesc' as const },
        ].map(f => (
          <div key={f.titleKey} style={{
            background: 'white',
            borderRadius: '18px',
            padding: '24px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '40px', marginBottom: '10px' }}>{f.emoji}</div>
            <div style={{ fontWeight: '800', fontSize: '16px', marginBottom: '6px' }}>{t(lang, f.titleKey)}</div>
            <div style={{ color: '#6B7280', fontSize: '13px', lineHeight: '1.5' }}>{t(lang, f.descKey)}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
        <a href="/auth/register" style={{
          padding: '16px 32px',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          borderRadius: '14px',
          fontSize: '17px',
          fontWeight: '800',
          textDecoration: 'none',
          boxShadow: '0 6px 20px rgba(102,126,234,0.4)',
          display: 'inline-block'
        }}>
          {t(lang, 'getStarted')}
        </a>
      </div>
    </div>
  )
}
