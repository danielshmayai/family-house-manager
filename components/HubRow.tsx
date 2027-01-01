'use client'
import React from 'react'

export function HubRow({ icon, label, desc, onClick, trailing }: {
  icon: string; label: string; desc?: string; onClick?: () => void; trailing?: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 14, width: '100%',
        background: 'none', border: 'none', borderBottom: '1px solid var(--color-line)',
        padding: '14px 4px', cursor: onClick ? 'pointer' : 'default', textAlign: 'start',
        WebkitTapHighlightColor: 'transparent', fontFamily: 'inherit',
      }}
    >
      <span style={{ fontSize: 22, flexShrink: 0 }} aria-hidden="true">{icon}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontWeight: 700, fontSize: 'clamp(14px,3.8vw,15px)', color: 'var(--color-ink)' }}>
          {label}
        </span>
        {desc && (
          <span style={{ display: 'block', fontSize: 'clamp(11px,3vw,12.5px)', color: 'var(--color-muted)' }}>
            {desc}
          </span>
        )}
      </span>
      {trailing ?? <span style={{ color: 'var(--color-muted)', fontSize: 18 }} aria-hidden="true">›</span>}
    </button>
  )
}

