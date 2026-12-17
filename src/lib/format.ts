/**
 * Display formatting for every number, amount and date in the app (DESIGN.md §10.1).
 * Components must use these helpers — no ad-hoc toFixed / toLocaleString.
 *
 * Inputs accept `number | string` because Drizzle returns Postgres numeric(12,2)
 * columns as strings. These helpers only FORMAT values; calculations must not
 * rely on them (see requirements §13.0 on decimal handling).
 */

import { TIME_ZONE } from "./time"

export { TIME_ZONE }

const LOCALE = "en-KE"
const DASH = "–"

type Numeric = number | string | null | undefined

function toNumber(value: Numeric): number | null {
  if (value === null || value === undefined || value === "") return null
  const n = typeof value === "number" ? value : Number(value)
  return Number.isFinite(n) ? n : null
}

function fmt(n: number, min: number, max: number): string {
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  }).format(n)
}

/** 4,250 · 12.5 · 12.35 — number part only (put the unit in muted text). */
export function formatKgValue(value: Numeric): string {
  const n = toNumber(value)
  return n === null ? DASH : fmt(n, 0, 2)
}

/** "4,250 kg", "12.5 kg" */
export function formatKg(value: Numeric): string {
  const n = toNumber(value)
  return n === null ? DASH : `${fmt(n, 0, 2)} kg`
}

/** kg → tonnes with 2 decimals: "12.35 t" */
export function formatTonnes(kg: Numeric): string {
  const n = toNumber(kg)
  return n === null ? DASH : `${fmt(n / 1000, 2, 2)} t`
}

/** "KES 1,250.00" (records) or "KES 1,250" with { whole: true } (KPI tiles) */
export function formatKes(value: Numeric, opts: { whole?: boolean } = {}): string {
  const n = toNumber(value)
  if (n === null) return DASH
  return opts.whole ? `KES ${fmt(Math.round(n), 0, 0)}` : `KES ${fmt(n, 2, 2)}`
}

/** Fixed decimals with thousands separators: 22.5 → "22.50" (prices per kg). */
export function formatFixed(value: Numeric, decimals = 2): string {
  const n = toNumber(value)
  return n === null ? DASH : fmt(n, decimals, decimals)
}

/** Percentage from a ratio: 0.384 → "38.4%". Null/NaN/Infinity (e.g. 0 ÷ 0) → "–". */
export function formatPct(ratio: Numeric): string {
  const n = toNumber(ratio)
  return n === null ? DASH : `${fmt(n * 100, 1, 1)}%`
}

function parts(date: Date | string, options: Intl.DateTimeFormatOptions) {
  const d = typeof date === "string" ? new Date(date) : date
  const map: Record<string, string> = {}
  for (const p of new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, ...options }).formatToParts(d)) {
    map[p.type] = p.value
  }
  return map
}

/**
 * "12/01/2027" in Africa/Nairobi.
 * Pass a Postgres `date` string ("2027-01-12") as-is: it is shown without time-zone shifting.
 */
export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return DASH
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-")
    return `${d}/${m}/${y}`
  }
  const p = parts(value, { day: "2-digit", month: "2-digit", year: "numeric" })
  return `${p.day}/${p.month}/${p.year}`
}

/** "14:05" (24-hour, Africa/Nairobi) */
export function formatTime(value: Date | string | null | undefined): string {
  if (!value) return DASH
  const p = parts(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  return `${p.hour}:${p.minute}`
}

/** "12/01/2027 14:05" */
export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return DASH
  return `${formatDate(value)} ${formatTime(value)}`
}
