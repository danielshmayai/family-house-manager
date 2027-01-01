'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import Card from '@/components/ui/Card'
import type { WalletCurrency } from '@/lib/robux'
import { MemberWallet, formatMoney } from '@/components/wallet/shared'

type Props = {
  lang: Lang
  memberWallets: MemberWallet[]
  setAdjustAmount: React.Dispatch<React.SetStateAction<string>>
  setAdjustDesc: React.Dispatch<React.SetStateAction<string>>
  setAdjustCurrency: React.Dispatch<React.SetStateAction<WalletCurrency>>
  setSelectedMember: React.Dispatch<React.SetStateAction<{ id: string; name: string | null; } | null>>
  formatRobux: (n: number, sign?: string) => string
}

export function MemberWallets({ lang, memberWallets, setAdjustAmount, setAdjustDesc, setAdjustCurrency, setSelectedMember, formatRobux }: Props) {
  return (
    <Card padding="sm">
      <p style={{ margin: '0 0 8px', fontWeight: 700, fontSize: 'clamp(13px,3.5vw,15px)', color: 'var(--color-ink)' }}>
        {t(lang, 'walletMembersTitle')}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {memberWallets.map(mw => (
          <button
            key={mw.id}
            onClick={() => { setAdjustAmount(''); setAdjustDesc(''); setAdjustCurrency('NIS'); setSelectedMember(mw.user) }}
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 14px', borderRadius: 'var(--radius-sm)', background: 'var(--color-surface)', border: 'none', cursor: 'pointer', width: '100%', textAlign: 'start', fontFamily: 'inherit', WebkitTapHighlightColor: 'transparent' }}
          >
            <span style={{ fontWeight: 600, fontSize: 'clamp(13px,3.5vw,15px)', color: 'var(--color-ink)' }}>
              {mw.user.name || mw.user.id}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {mw.availablePoints > 0 && (
                <span style={{ fontSize: 'clamp(11px,2.5vw,12px)', color: 'var(--color-warning)', background: 'var(--color-warning-bg)', borderRadius: 6, padding: '2px 8px', fontWeight: 600 }}>
                  ⭐ {mw.availablePoints}
                </span>
              )}
              {mw.robuxBalance !== 0 && (
                <span style={{ fontSize: 'clamp(11px,2.5vw,12px)', color: 'var(--color-brand-deep)', background: '#ede9fe', borderRadius: 6, padding: '2px 8px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  🎮 {formatRobux(mw.robuxBalance)}
                </span>
              )}
              <span style={{ fontWeight: 800, fontSize: 'clamp(14px,4vw,16px)', color: mw.balance > 0 ? 'var(--color-success)' : mw.balance < 0 ? 'var(--color-danger)' : 'var(--color-muted)' }}>
                {formatMoney(mw.balance)}
              </span>
              <span style={{ color: 'var(--color-muted)' }} aria-hidden="true">›</span>
            </span>
          </button>
        ))}
      </div>
    </Card>
  )
}
