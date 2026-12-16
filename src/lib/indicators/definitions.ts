/**
 * Indicators (requirements §8) and dashboard filters (§9). Pure module: the
 * ratio helpers here are the only place a percentage or average is worked out,
 * so dashboards and (P9) reports always agree.
 *
 * Every weight stays a numeric(12,2) string until it is shown; ratios come back
 * as numbers (or null when the whole is 0, shown as "–").
 */
import { addDecimal, compareDecimal, ratio, type DecimalInput } from "@/lib/decimal"
import { readDate, readEnum, readId, toQueryString, type RawParams } from "@/lib/records/list-params"
import { monthRange, quarterRange, todayNairobi, type DateString } from "@/lib/time"

/* ------------------------------------------------------------------ period */

export const PERIOD_PRESETS = ["this_month", "last_month", "this_quarter", "last_12_months", "custom"] as const
export type PeriodPreset = (typeof PERIOD_PRESETS)[number]

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  this_month: "This month",
  last_month: "Last month",
  this_quarter: "This quarter",
  last_12_months: "Last 12 months",
  custom: "Custom dates",
}

const ym = (date: DateString) => ({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) })

/** Shift a (year, month) by n months. */
export function addMonths(y: number, m: number, n: number): { y: number; m: number } {
  const i = y * 12 + (m - 1) + n
  return { y: Math.floor(i / 12), m: (i % 12) + 1 }
}

/**
 * The date range for a preset, in Nairobi. "Custom" uses from/to (swapped if
 * reversed); with either missing it falls back to this month.
 */
export function resolvePeriod(
  preset: PeriodPreset,
  custom: { from: DateString | null; to: DateString | null },
  now: Date = new Date()
): { from: DateString; to: DateString } {
  const today = todayNairobi(now)
  const { y, m } = ym(today)
  switch (preset) {
    case "last_month": {
      const p = addMonths(y, m, -1)
      return monthRange(p.y, p.m)
    }
    case "this_quarter":
      return quarterRange(y, Math.ceil(m / 3))
    case "last_12_months": {
      const p = addMonths(y, m, -11)
      return { from: monthRange(p.y, p.m).from, to: monthRange(y, m).to }
    }
    case "custom": {
      let { from, to } = custom
      if (from && to) {
        if (from > to) [from, to] = [to, from]
        return { from, to }
      }
      return monthRange(y, m)
    }
    default:
      return monthRange(y, m)
  }
}

/* ----------------------------------------------------------------- filters */

export interface DashboardFilters {
  preset: PeriodPreset
  from: DateString
  to: DateString
  subCountyId: string | null
  siteId: string | null
  materialId: string | null
}

/** ?period=last_month&from=…&to=…&subcounty=…&site=…&material=… (County and cooperative dashboards). */
export function parseDashboardParams(params: RawParams, now: Date = new Date()): DashboardFilters {
  const from = readDate(params, "from")
  const to = readDate(params, "to")
  // Dates without a preset mean custom (e.g. a link from a report).
  const preset = readEnum(params, "period", PERIOD_PRESETS) ?? (from && to ? "custom" : "this_month")
  return {
    preset,
    ...resolvePeriod(preset, { from, to }, now),
    subCountyId: readId(params, "subcounty"),
    siteId: readId(params, "site"),
    materialId: readId(params, "material"),
  }
}

export function dashboardFiltersToQuery(f: DashboardFilters) {
  return {
    period: f.preset === "this_month" ? null : f.preset,
    from: f.preset === "custom" ? f.from : null,
    to: f.preset === "custom" ? f.to : null,
    subcounty: f.subCountyId,
    site: f.siteId,
    material: f.materialId,
  }
}

export const dashboardQueryString = (f: DashboardFilters) => toQueryString(dashboardFiltersToQuery(f))

/* ------------------------------------------------------------- month series */

/** "YYYY-MM" keys for the n months ending with the month of `end`, oldest first. */
export function monthKeys(end: DateString, n = 12): string[] {
  const { y, m } = ym(end)
  return Array.from({ length: n }, (_, i) => {
    const p = addMonths(y, m, i - (n - 1))
    return `${p.y}-${String(p.m).padStart(2, "0")}`
  })
}

/** The date range covered by monthKeys(end, n). */
export function monthSeriesRange(end: DateString, n = 12): { from: DateString; to: DateString } {
  const keys = monthKeys(end, n)
  const first = keys[0].split("-").map(Number)
  const last = keys[keys.length - 1].split("-").map(Number)
  return { from: monthRange(first[0], first[1]).from, to: monthRange(last[0], last[1]).to }
}

/** "2026-10" → "Oct 2026" (chart axis). */
export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number)
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)))
}

/**
 * One row per month key with every series filled (0 when a month has no rows),
 * so a chart never skips an empty month.
 */
export function fillMonths<K extends string>(keys: string[], rows: ReadonlyArray<{ month: string; series: K; value: string }>, series: readonly K[]) {
  return keys.map((month) => {
    const row: Record<string, string> = { month }
    for (const s of series) row[s] = "0.00"
    for (const r of rows) if (r.month === month) row[r.series] = addDecimal(row[r.series], r.value)
    return row as { month: string } & Record<K, string>
  })
}

/* ------------------------------------------------------- ratio indicators */

/** A sum of weights and the part of it that was estimated (RPT-03). */
export interface WeightSum {
  kg: string
  estimatedKg: string
}

export const ZERO_WEIGHT: WeightSum = { kg: "0.00", estimatedKg: "0.00" }

export function addWeights(...sums: WeightSum[]): WeightSum {
  return { kg: addDecimal(...sums.map((s) => s.kg)), estimatedKg: addDecimal(...sums.map((s) => s.estimatedKg)) }
}

/** Recovery rate: recovered ÷ received at MRF. */
export function recoveryRate(recoveredKg: DecimalInput, receivedKg: DecimalInput): number | null {
  return ratio(recoveredKg, receivedKg)
}

/** Diversion from dumpsite: recovered ÷ (recovered + disposed). */
export function diversionRate(recoveredKg: DecimalInput, disposedKg: DecimalInput): number | null {
  return ratio(recoveredKg, addDecimal(recoveredKg, disposedKg))
}

/** Estimated share: kg flagged estimated ÷ total kg. */
export function estimatedShare(sum: WeightSum): number | null {
  return ratio(sum.estimatedKg, sum.kg)
}

/** Average price (KES/kg): revenue ÷ kg sold. */
export function averagePrice(revenueKes: DecimalInput, kg: DecimalInput): number | null {
  return ratio(revenueKes, kg)
}

/** kg per active member: member delivery kg ÷ active members. */
export function kgPerMember(kg: DecimalInput, activeMembers: number): number | null {
  return activeMembers > 0 ? ratio(kg, activeMembers) : null
}

/** "Data from 01/10/2026 to 31/10/2026 · 14% estimated" (DESIGN.md §10.3). */
export function estimatedNote(share: number | null): string | null {
  if (share === null) return null
  const pct = Math.round(share * 1000) / 10
  return pct === 0 ? "all weighed" : `${pct}% estimated`
}

/** True when any weight was entered. */
export const hasWeight = (s: WeightSum) => compareDecimal(s.kg, 0) > 0

/* ------------------------------------------------------------ chart helpers */

/** Material group colours (DESIGN.md §3.3), as CSS variables that follow the theme. */
export const GROUP_COLORS: Record<string, string> = {
  organic: "var(--chart-1)",
  paper: "var(--chart-2)",
  plastics: "var(--chart-3)",
  glass: "var(--chart-4)",
  metals: "var(--chart-5)",
  other: "var(--chart-6)",
  residual: "var(--chart-7)",
}

/** kg (numeric string) → tonnes as a number for plotting, 2 decimals. Display only. */
export const tonnesForChart = (kg: DecimalInput) => Math.round(Number(kg) / 10) / 100

/** numeric string → number for plotting. Display only. */
export const numberForChart = (v: DecimalInput) => Math.round(Number(v) * 100) / 100
