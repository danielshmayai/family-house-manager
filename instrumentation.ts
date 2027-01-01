const INTERVAL_MS = 10 * 60_000

/** Runs once when the server starts. Fly keeps one machine up, so an in-process timer is enough. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { processDuePayments } = await import('./lib/recurringPayments')

  const run = () => processDuePayments()
    .then(paid => { if (paid > 0) console.log(`[recurring] paid ${paid}`) })
    .catch(error => console.error('[recurring] run failed:', error))

  setInterval(run, INTERVAL_MS).unref()
  void run()
}
