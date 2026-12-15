/**
 * Calendar-date rules for the app, always in Africa/Nairobi (requirements §13.0).
 *
 * The server (Vercel) runs in UTC. Never use `new Date().toISOString().slice(0, 10)`
 * or date-fns `startOfDay()` for a business date: between 00:00 and 03:00 Nairobi
 * time those give yesterday's date. Use these helpers instead.
 *
 * Business dates (record date, site-day, report period) are plain "YYYY-MM-DD"
 * strings, matching Postgres `date` columns as Drizzle returns them.
 */

export const TIME_ZONE = "Africa/Nairobi"

/** A calendar date as "YYYY-MM-DD". */
export type DateString = string

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const ymdFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** The Nairobi calendar date of an instant: 2027-01-11T22:30Z → "2027-01-12". */
export function toNairobiDate(instant: Date): DateString {
  // en-CA formats as YYYY-MM-DD.
  return ymdFormatter.format(instant)
}

/** Today's date in Nairobi. Pass `now` in tests. */
export function todayNairobi(now: Date = new Date()): DateString {
  return toNairobiDate(now)
}

/** True for a real calendar date in "YYYY-MM-DD" form (rejects 2027-02-30). */
export function isDateString(value: unknown): value is DateString {
  if (typeof value !== "string") return false
  const m = DATE_RE.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

function assertDate(value: DateString): void {
  if (!isDateString(value)) throw new RangeError(`Invalid date "${value}", expected YYYY-MM-DD`)
}

/** Offset of Nairobi from UTC in minutes at `instant` (180; computed, not hard-coded). */
function nairobiOffsetMinutes(instant: Date): number {
  const p: Record<string, number> = {}
  for (const part of new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant)) {
    if (part.type !== "literal") p[part.type] = Number(part.value)
  }
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return Math.round((asUtc - instant.getTime()) / 60000)
}

/** The UTC instant at which a Nairobi calendar date starts (00:00 Nairobi). */
export function startOfNairobiDay(date: DateString): Date {
  assertDate(date)
  const [y, m, d] = date.split("-").map(Number)
  const guess = new Date(Date.UTC(y, m - 1, d))
  return new Date(guess.getTime() - nairobiOffsetMinutes(guess) * 60000)
}

/**
 * Half-open UTC range [start, end) covering a Nairobi date, for filtering
 * `timestamptz` columns: `gte(col, start)` and `lt(col, end)`.
 */
export function nairobiDayRange(date: DateString): { start: Date; end: Date } {
  return { start: startOfNairobiDay(date), end: startOfNairobiDay(addDays(date, 1)) }
}

/** Calendar arithmetic on date strings: addDays("2027-02-28", 1) → "2027-03-01". */
export function addDays(date: DateString, days: number): DateString {
  assertDate(date)
  const [y, m, d] = date.split("-").map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + days))
  return t.toISOString().slice(0, 10)
}

/** Compare two date strings: negative, 0 or positive. */
export function compareDates(a: DateString, b: DateString): number {
  assertDate(a)
  assertDate(b)
  return a < b ? -1 : a > b ? 1 : 0
}

/** True if `date` is after today in Nairobi (records may not be dated in the future). */
export function isFutureDate(date: DateString, now: Date = new Date()): boolean {
  return compareDates(date, todayNairobi(now)) > 0
}

/** First and last date of a month: monthRange(2027, 2) → { from: "2027-02-01", to: "2027-02-28" }. */
export function monthRange(year: number, month: number): { from: DateString; to: DateString } {
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RangeError(`Invalid month ${month}`)
  const from = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { from, to: `${from.slice(0, 8)}${String(lastDay).padStart(2, "0")}` }
}

/** Quarter (1–4) range: quarterRange(2027, 1) → { from: "2027-01-01", to: "2027-03-31" }. */
export function quarterRange(year: number, quarter: number): { from: DateString; to: DateString } {
  if (!Number.isInteger(quarter) || quarter < 1 || quarter > 4) throw new RangeError(`Invalid quarter ${quarter}`)
  return { from: monthRange(year, quarter * 3 - 2).from, to: monthRange(year, quarter * 3).to }
}
