import type { CSSProperties } from 'react'

/** 16px text, because iOS zooms the page into any smaller input. */
export const formInputStyle: CSSProperties = {
  width: '100%', minHeight: 44, padding: '10px 14px', boxSizing: 'border-box',
  border: '2px solid var(--color-line)', borderRadius: 'var(--radius-sm)',
  fontSize: 16, fontFamily: 'inherit', background: 'var(--color-card)', color: 'var(--color-ink)',
}
