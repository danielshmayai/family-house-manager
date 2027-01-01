import type { WalletCurrency } from '@/lib/robux'

export type Transaction = {
  id: string
  amount: number
  currency: WalletCurrency
  type: 'CREDIT' | 'DEBIT' | 'POINTS_CONVERSION' | 'RECURRING'
  description: string | null
  pointsUsed: number | null
  createdAt: string
}

export type AllTransaction = Transaction & {
  wallet: { user: { id: string; name: string | null } }
}

export type WalletRequest = {
  id: string
  amount: number
  description: string | null
  status: 'PENDING' | 'APPROVED' | 'DENIED'
  createdAt: string
  user?: { id: string; name: string | null; email: string }
}

export type WalletData = {
  id: string
  balance: number
  robuxBalance: number
  availablePoints: number
  transactions: Transaction[]
}

export type MemberWallet = {
  id: string
  balance: number
  robuxBalance: number
  availablePoints: number
  user: { id: string; name: string | null }
}

export type Coin = { id: number; x: number; y: number; size: number; delay: number; rotation: number }

export function generateCoins(count: number): Coin[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: 20 + Math.random() * 60,
    y: 30 + Math.random() * 40,
    size: 20 + Math.floor(Math.random() * 16),
    delay: Math.random() * 700,
    rotation: Math.floor(Math.random() * 360)
  }))
}

export function playBlingSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
    const notes = [523.25, 659.25, 783.99, 1046.5] // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.1)
      gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.1)
      gain.gain.linearRampToValueAtTime(0.3, ctx.currentTime + i * 0.1 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.1 + 0.4)
      osc.start(ctx.currentTime + i * 0.1)
      osc.stop(ctx.currentTime + i * 0.1 + 0.4)
    })
  } catch {
    // Audio not supported — silent fallback
  }
}

export function formatMoney(amount: number) {
  return `${amount < 0 ? '-' : ''}₪${Math.abs(amount).toFixed(2)}`
}
