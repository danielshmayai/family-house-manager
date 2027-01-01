'use client'
import { useLang } from '@/lib/language-context'
import { t } from '@/lib/i18n'
import type { WalletCurrency } from '@/lib/robux'

export function CurrencyToggle({ value, onChange }: { value: WalletCurrency; onChange: (c: WalletCurrency) => void }) {
  const { lang } = useLang()
  return (
    <div role="group" style={{ display: 'flex', gap: 8 }}>
      {(['NIS', 'ROBUX'] as const).map(c => {
        const selected = value === c
        return (
          <button
            key={c}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(c)}
            style={{ flex: 1, padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: `2px solid ${selected ? 'var(--color-brand)' : 'var(--color-line)'}`, background: selected ? 'var(--color-brand)' : 'var(--color-card)', color: selected ? '#fff' : 'var(--color-ink)', fontWeight: 700, fontSize: 'clamp(13px,3.5vw,14px)', cursor: 'pointer', fontFamily: 'inherit' }}
          >
            {t(lang, c === 'ROBUX' ? 'walletCurrencyRobux' : 'walletCurrencyNis')}
          </button>
        )
      })}
    </div>
  )
}
