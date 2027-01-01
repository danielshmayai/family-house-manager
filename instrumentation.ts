const INTERVAL_MS = 10 * 60_000

/** Runs once when the server starts. Fly keeps one machine up, so an in-process timer is enough. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { processDuePayments } = await import('./lib/recurringPayments')
  const { processDueRotations } = await import('./lib/rotations')

  const run = async (name: string, job: () => Promise<number>) => {
    try {
      const count = await job()
      if (count > 0) console.log(`[${name}] processed ${count}`)
    } catch (error) {
      console.error(`[${name}] run failed:`, error)
    }
  }
  const runAll = async () => {
    await run('recurring', () => processDuePayments())
    await run('rotation', () => processDueRotations())
  }

  setInterval(runAll, INTERVAL_MS).unref()
  void runAll()
}
