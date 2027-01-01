// The server runs in UTC, but "today" means the family's calendar day.
const TIME_ZONE = process.env.APP_TIME_ZONE || 'Asia/Jerusalem'

const dateFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE })
const wallClock = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE, hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
})

/** Calendar date in the family's time zone, as YYYY-MM-DD. */
export function localDate(at: Date = new Date()): string {
  return dateFormat.format(at)
}

function offsetMs(at: Date): number {
  const p = Object.fromEntries(wallClock.formatToParts(at).map(x => [x.type, Number(x.value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at.getTime() / 1000) * 1000
}

/** The instant a local calendar day begins. Out-of-range days roll over, as in Date.UTC. */
export function localMidnight(year: number, month: number, day: number): Date {
  const asUtc = Date.UTC(year, month - 1, day)
  const guess = new Date(asUtc - offsetMs(new Date(asUtc)))
  // The offset can differ between the two instants on a clock-change day
  return new Date(asUtc - offsetMs(guess))
}

/** Start of the local day `daysFromToday` days away from `now`. */
export function startOfLocalDay(daysFromToday = 0, now: Date = new Date()): Date {
  const [y, m, d] = localDate(now).split('-').map(Number)
  return localMidnight(y, m, d + daysFromToday)
}
