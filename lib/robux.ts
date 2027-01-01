export type WalletCurrency = 'NIS' | 'ROBUX'

export const DEFAULT_ROBUX_PER_NIS = 20
export const MAX_ROBUX_PER_NIS = 10_000

export function isWalletCurrency(value: unknown): value is WalletCurrency {
  return value === 'NIS' || value === 'ROBUX'
}

/**
 * Robux only exist as whole units, so the result is rounded down.
 * The epsilon keeps float noise (0.29 * 100 = 28.999…) from costing a Robux.
 */
export function pointsToRobux(points: number, pointToNisRate: number, robuxPerNis: number): number {
  const robux = Math.floor(points * pointToNisRate * robuxPerNis + 1e-6)
  return Number.isFinite(robux) && robux > 0 ? robux : 0
}

/** Smallest number of points that yields at least one Robux. */
export function minPointsForOneRobux(pointToNisRate: number, robuxPerNis: number): number {
  return Math.ceil(1 / (pointToNisRate * robuxPerNis) - 1e-6)
}
