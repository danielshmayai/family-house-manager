'use client'
import React from 'react'
import { t, type Lang } from '@/lib/i18n'
import Button from '@/components/ui/Button'
import type { WalletCurrency } from '@/lib/robux'
import { formatMoney } from '@/components/wallet/shared'
import { CurrencyToggle } from '@/components/wallet/CurrencyToggle'

type Props = {
  handleConvert: (e: React.FormEvent) => Promise<void>
  robuxPerNis: number
  convertCurrency: WalletCurrency
  setConvertMsg: React.Dispatch<React.SetStateAction<string>>
  setConvertCurrency: React.Dispatch<React.SetStateAction<WalletCurrency>>
  setConvertPoints: React.Dispatch<React.SetStateAction<string>>
  pointsAvailable: number
  lang: Lang
  isRtl: boolean
  minPoints: number
  maxConvertNis: number
  effectiveConvertCurrency: WalletCurrency
  maxConvertRobux: number
  convertPoints: string
  inputStyle: React.CSSProperties
  belowMinimum: boolean
  enteredPoints: number
  tooFewForRobux: boolean
  formatRobux: (n: number, sign?: string) => string
  previewRobux: number
  rate: number
  convertMsg: string
  converting: boolean
}

export function ConvertForm({ handleConvert, robuxPerNis, convertCurrency, setConvertMsg, setConvertCurrency, setConvertPoints, pointsAvailable, lang, isRtl, minPoints, maxConvertNis, effectiveConvertCurrency, maxConvertRobux, convertPoints, inputStyle, belowMinimum, enteredPoints, tooFewForRobux, formatRobux, previewRobux, rate, convertMsg, converting }: Props) {
  return (
    <form onSubmit={handleConvert} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {robuxPerNis > 0 && <CurrencyToggle value={convertCurrency} onChange={c => { setConvertMsg(''); setConvertCurrency(c) }} />}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <span
          onClick={() => setConvertPoints(String(pointsAvailable))}
          style={{ background: 'var(--color-warning-bg)', color: 'var(--color-warning)', borderRadius: 8, padding: '4px 10px', fontSize: 'clamp(12px,3vw,13px)', fontWeight: 600, cursor: 'pointer', userSelect: 'none' }}
        >
          {t(lang, 'walletPointsAvailable')(pointsAvailable)}
        </span>
        <span style={{ background: '#ede9fe', color: 'var(--color-brand-deep)', borderRadius: 8, padding: '4px 10px', fontSize: 'clamp(12px,3vw,13px)', fontWeight: 600 }}>
          {isRtl ? `מינימום: ${minPoints} נק'` : `Min: ${minPoints} pts`}
        </span>
        {maxConvertNis > 0 && (
          <span style={{ background: 'var(--color-success-bg)', color: 'var(--color-success)', borderRadius: 8, padding: '4px 10px', fontSize: 'clamp(12px,3vw,13px)', fontWeight: 600 }}>
            {effectiveConvertCurrency === 'ROBUX' ? t(lang, 'walletConvertMaxRobux')(maxConvertRobux) : t(lang, 'walletConvertMax')(maxConvertNis)}
          </span>
        )}
      </div>
      <input
        type="number"
        min={minPoints}
        max={pointsAvailable}
        value={convertPoints}
        onChange={e => setConvertPoints(e.target.value)}
        placeholder={String(minPoints)}
        style={{ ...inputStyle, borderColor: belowMinimum ? '#fca5a5' : 'var(--color-line)' }}
      />
      {belowMinimum && (
        <p style={{ margin: 0, color: 'var(--color-danger)', fontWeight: 600, fontSize: 'clamp(12px,3vw,13px)' }}>
          {isRtl ? `נדרש מינימום של ${minPoints} נקודות להמרה` : `Minimum ${minPoints} points required to convert`}
        </p>
      )}
      {!belowMinimum && enteredPoints > 0 && (
        <p style={{ margin: 0, fontWeight: 700, fontSize: 'clamp(13px,3.5vw,14px)', color: tooFewForRobux ? 'var(--color-danger)' : 'var(--color-success)' }}>
          {tooFewForRobux
            ? t(lang, 'walletRobuxTooFew')
            : t(lang, 'walletConvertPreview')(effectiveConvertCurrency === 'ROBUX' ? formatRobux(previewRobux) : formatMoney(enteredPoints * rate))}
        </p>
      )}
      {convertMsg && (
        <p style={{ margin: 0, color: 'var(--color-danger)', fontWeight: 600, fontSize: 'clamp(13px,3.5vw,14px)' }}>{convertMsg}</p>
      )}
      <Button type="submit" disabled={converting || !convertPoints || belowMinimum || tooFewForRobux || (enteredPoints || 0) <= 0} fullWidth>
        {converting ? t(lang, 'walletConverting') : t(lang, 'walletConvertBtn')}
      </Button>
    </form>
  )
}
