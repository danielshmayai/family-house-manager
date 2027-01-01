'use client'
import LanguageToggle from '@/components/LanguageToggle'
import { t, type Lang } from '@/lib/i18n'

type Props = {
  lang: Lang
}

export function GuestHeader({ lang }: Props) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 'clamp(22px, 5.5vw, 30px)', fontWeight: '800' }}>
          🏡 FamFlow
        </h1>
        <p style={{ margin: '4px 0 0', opacity: 0.9, fontSize: 'clamp(13px, 3vw, 15px)' }}>
          {t(lang, 'appTagline')}
        </p>
      </div>
      <div style={{ display: 'flex', gap: '8px', flexShrink: 0, alignItems: 'center' }}>
        <LanguageToggle />
        <a href="/auth/login" style={{
          padding: 'clamp(10px, 2.5vw, 12px) clamp(14px, 3.5vw, 18px)',
          background: 'rgba(255,255,255,0.25)',
          border: '2px solid rgba(255,255,255,0.5)',
          borderRadius: '12px',
          color: 'white',
          fontSize: 'clamp(13px, 3.5vw, 15px)',
          fontWeight: '700',
          textDecoration: 'none',
          display: 'inline-block',
          WebkitTapHighlightColor: 'transparent'
        }}>
          {t(lang, 'signIn')}
        </a>
        <a href="/auth/register" style={{
          padding: 'clamp(10px, 2.5vw, 12px) clamp(14px, 3.5vw, 18px)',
          background: 'white',
          border: '2px solid white',
          borderRadius: '12px',
          color: '#667eea',
          fontSize: 'clamp(13px, 3.5vw, 15px)',
          fontWeight: '700',
          textDecoration: 'none',
          display: 'inline-block',
          WebkitTapHighlightColor: 'transparent'
        }}>
          {t(lang, 'signUp')}
        </a>
      </div>
    </div>
  )
}
