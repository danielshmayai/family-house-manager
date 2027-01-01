'use client'

export function InfoPill({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div style={{ flex: '1 0 120px' }}>
      <div style={{ fontSize: '11px', color: '#9CA3AF', fontWeight: '600' }}>{icon} {label}</div>
      <div style={{ fontSize: '14px', color: '#1F2937', fontWeight: '700' }}>{value}</div>
    </div>
  )
}
