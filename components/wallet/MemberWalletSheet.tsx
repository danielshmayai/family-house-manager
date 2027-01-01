'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import Button from '@/components/ui/Button'
import Sheet from '@/components/ui/Sheet'
import type { WalletCurrency } from '@/lib/robux'
import { Transaction, AllTransaction, formatMoney } from '@/components/wallet/shared'
import { CurrencyToggle } from '@/components/wallet/CurrencyToggle'

type Props = {
  setSelectedMember: React.Dispatch<React.SetStateAction<{ id: string; name: string | null; } | null>>
  memberName: string
  lang: Lang
  memberBalance: number
  robuxPerNis: number
  memberRobux: number
  formatRobux: (n: number, sign?: string) => string
  copySummary: () => Promise<void>
  summaryCopied: boolean
  isRtl: boolean
  shareSummary: () => Promise<void>
  adjustCurrency: WalletCurrency
  setAdjustAmount: React.Dispatch<React.SetStateAction<string>>
  setAdjustCurrency: React.Dispatch<React.SetStateAction<WalletCurrency>>
  adjustAmount: string
  inputStyle: React.CSSProperties
  adjustDesc: string
  setAdjustDesc: React.Dispatch<React.SetStateAction<string>>
  handleAdjust: (type: "CREDIT" | "DEBIT") => Promise<void>
  adjusting: boolean
  memberTxs: AllTransaction[]
  TxRow: ({ tx, who, trailing }: { tx: Transaction; who?: string | null; trailing?: React.ReactNode; }) => React.ReactNode
  cancelTx: (txId: string) => Promise<void>
}

export function MemberWalletSheet({ setSelectedMember, memberName, lang, memberBalance, robuxPerNis, memberRobux, formatRobux, copySummary, summaryCopied, isRtl, shareSummary, adjustCurrency, setAdjustAmount, setAdjustCurrency, adjustAmount, inputStyle, adjustDesc, setAdjustDesc, handleAdjust, adjusting, memberTxs, TxRow, cancelTx }: Props) {
  return (
    <Sheet open onClose={() => setSelectedMember(null)} title={`💰 ${memberName}`}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Balance */}
        <div style={{ background: 'linear-gradient(135deg,#f59e0b,#d97706)', borderRadius: 'var(--radius-sm)', padding: '14px 18px', textAlign: 'center' }}>
          <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 'clamp(10px,2.5vw,12px)', fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase', margin: '0 0 4px' }}>
            {t(lang, 'walletBalance')}
          </p>
          <p style={{ color: '#fff', fontSize: 'clamp(26px,7vw,36px)', fontWeight: 900, margin: 0, lineHeight: 1 }}>
            {formatMoney(memberBalance)}
          </p>
          {(robuxPerNis > 0 || memberRobux !== 0) && (
            <p style={{ color: '#fff', fontSize: 'clamp(14px,4vw,17px)', fontWeight: 700, margin: '8px 0 0' }}>
              🎮 {formatRobux(memberRobux)}
            </p>
          )}
        </div>

        {/* Copy / share */}
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" onClick={copySummary} style={{ flex: 1, color: summaryCopied ? 'var(--color-success)' : undefined }}>
            {summaryCopied ? (isRtl ? '✓ הועתק!' : '✓ Copied!') : (isRtl ? '📋 העתק סיכום' : '📋 Copy Summary')}
          </Button>
          <Button variant="secondary" onClick={shareSummary} style={{ flex: 1 }}>
            {isRtl ? '📤 שתף' : '📤 Share'}
          </Button>
        </div>

        {/* Adjust balance (folded in from the old standalone form) */}
        <div style={{ background: 'var(--color-surface)', borderRadius: 'var(--radius-sm)', padding: '12px 14px' }}>
          <p style={{ margin: '0 0 8px', fontWeight: 700, fontSize: 'clamp(12px,3.2vw,14px)', color: 'var(--color-ink)' }}>
            {t(lang, 'walletAdjustTitle')}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {(robuxPerNis > 0 || memberRobux !== 0) && (
              <CurrencyToggle value={adjustCurrency} onChange={c => { setAdjustAmount(''); setAdjustCurrency(c) }} />
            )}
            <input
              type="number" min={adjustCurrency === 'ROBUX' ? 1 : 0.01} step={adjustCurrency === 'ROBUX' ? 1 : 0.01}
              value={adjustAmount}
              onChange={e => setAdjustAmount(e.target.value)}
              placeholder={t(lang, adjustCurrency === 'ROBUX' ? 'walletRobuxAdjustAmount' : 'walletAdjustAmount')}
              style={{ ...inputStyle, background: '#fff' }}
            />
            <input
              type="text"
              value={adjustDesc}
              onChange={e => setAdjustDesc(e.target.value)}
              placeholder={t(lang, 'walletAdjustDesc')}
              style={{ ...inputStyle, background: '#fff' }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <Button
                onClick={() => handleAdjust('CREDIT')}
                disabled={adjusting || !adjustAmount}
                style={{ flex: 1, background: 'var(--color-success)', boxShadow: 'none' }}
              >
                + {t(lang, 'walletTxCredit')}
              </Button>
              <Button
                onClick={() => handleAdjust('DEBIT')}
                disabled={adjusting || !adjustAmount}
                style={{ flex: 1, background: 'var(--color-danger)', boxShadow: 'none' }}
              >
                − {t(lang, 'walletTxDebit')}
              </Button>
            </div>
          </div>
        </div>

        {/* Transactions with undo */}
        {memberTxs.length === 0 ? (
          <p style={{ color: 'var(--color-muted)', textAlign: 'center', padding: '20px 0', fontSize: 'clamp(13px,3.5vw,15px)', margin: 0 }}>
            {isRtl ? 'אין עסקאות עדיין' : 'No transactions yet'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {memberTxs.map(tx => (
              <TxRow
                key={tx.id}
                tx={tx}
                trailing={
                  <button
                    onClick={() => cancelTx(tx.id)}
                    aria-label={isRtl ? 'בטל עסקה' : 'Cancel transaction'}
                    style={{ background: 'var(--color-danger-bg)', border: 'none', borderRadius: 6, padding: '4px 8px', fontSize: 'clamp(10px,2.5vw,11px)', fontWeight: 700, color: 'var(--color-danger)', cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit' }}
                  >
                    {isRtl ? 'בטל' : 'Undo'}
                  </button>
                }
              />
            ))}
          </div>
        )}
      </div>
    </Sheet>
  )
}
