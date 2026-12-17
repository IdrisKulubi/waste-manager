/**
 * Standard reports R1–R4 (requirements §10.1, RPT-01, RPT-03). Pure module: codes,
 * who may run which report, periods, and the document shape the PDF and Excel
 * renderers both draw from. The figures come from the P7 indicator service only.
 */
import type { AppRole } from "@/lib/auth/roles"
import { addMonths } from "@/lib/indicators/definitions"
import { formatFixed, formatKes, formatKgValue, formatPct, formatTonnes } from "@/lib/format"
import { monthRange, quarterRange, todayNairobi, type DateString } from "@/lib/time"

export const REPORT_CODES = ["R1", "R2", "R3", "R4"] as const
export type ReportCode = (typeof REPORT_CODES)[number]

export type PeriodKind = "month" | "quarter"

export const REPORTS: Record<ReportCode, { title: string; audience: string; summary: string; periods: readonly PeriodKind[] }> = {
  R1: {
    title: "Monthly waste summary",
    audience: "County, Assembly",
    summary: "Every indicator for the month, by site, sub-county and material, compared with the previous month.",
    periods: ["month"],
  },
  R2: {
    title: "Quarterly report",
    audience: "County, NEMA, GIZ/NDC",
    summary: "Quarter totals and monthly breakdown, recovery and diversion rates, tonnes diverted from the dumpsites (NDC).",
    periods: ["quarter"],
  },
  R3: {
    title: "Material flow and EPR volumes",
    audience: "PROs, County",
    summary: "kg recovered and sold by material and buyer type, average prices, weighed or estimated.",
    periods: ["month", "quarter"],
  },
  R4: {
    title: "Cooperative monthly report",
    audience: "Cooperative leaders",
    summary: "Active members by sex, age band and disability; deliveries; sales and revenue; payments to members.",
    periods: ["month"],
  },
}

/**
 * Who may run each report (§3.1 "Reports" row). County reports R1–R3: the County,
 * the MRF supervisor (own site only) and viewers. R4, the cooperative report: the
 * cooperative and system administrators and viewers; it holds aggregates only.
 */
export const REPORT_ROLES: Record<ReportCode, readonly AppRole[]> = {
  R1: ["sys_admin", "county_officer", "mrf_supervisor", "viewer"],
  R2: ["sys_admin", "county_officer", "mrf_supervisor", "viewer"],
  R3: ["sys_admin", "county_officer", "mrf_supervisor", "viewer"],
  R4: ["sys_admin", "coop_admin", "viewer"],
}

export const REPORT_PAGE_ROLES: readonly AppRole[] = ["sys_admin", "county_officer", "mrf_supervisor", "coop_admin", "viewer"]

export function isReportCode(value: unknown): value is ReportCode {
  return typeof value === "string" && (REPORT_CODES as readonly string[]).includes(value)
}

export function canRunReport(role: AppRole, code: ReportCode): boolean {
  return REPORT_ROLES[code].includes(role)
}

export function reportsForRole(role: AppRole): ReportCode[] {
  return REPORT_CODES.filter((c) => canRunReport(role, c))
}

/* ------------------------------------------------------------------ periods */

export interface ReportPeriod {
  kind: PeriodKind
  /** "2026-12" or "2026-Q4" */
  key: string
  label: string
  from: DateString
  to: DateString
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export function monthPeriod(y: number, m: number): ReportPeriod {
  return { kind: "month", key: `${y}-${String(m).padStart(2, "0")}`, label: `${MONTHS[m - 1]} ${y}`, ...monthRange(y, m) }
}

export function quarterPeriod(y: number, q: number): ReportPeriod {
  const first = MONTHS[(q - 1) * 3].slice(0, 3)
  const last = MONTHS[(q - 1) * 3 + 2].slice(0, 3)
  return { kind: "quarter", key: `${y}-Q${q}`, label: `Q${q} ${y} (${first}–${last})`, ...quarterRange(y, q) }
}

/** "2026-12" → December 2026; "2026-Q4" → Q4 2026. Null when it is neither. */
export function parsePeriodKey(key: string | null | undefined): ReportPeriod | null {
  if (!key) return null
  let m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(key)
  if (m) return monthPeriod(Number(m[1]), Number(m[2]))
  m = /^(\d{4})-Q([1-4])$/.exec(key)
  if (m) return quarterPeriod(Number(m[1]), Number(m[2]))
  return null
}

/** The previous month or quarter. */
export function previousPeriod(p: ReportPeriod): ReportPeriod {
  const [y, rest] = p.key.split("-")
  if (p.kind === "month") {
    const prev = addMonths(Number(y), Number(rest), -1)
    return monthPeriod(prev.y, prev.m)
  }
  const q = Number(rest.slice(1))
  return q === 1 ? quarterPeriod(Number(y) - 1, 4) : quarterPeriod(Number(y), q - 1)
}

/** The months inside a period, oldest first. */
export function monthsOf(p: ReportPeriod): ReportPeriod[] {
  if (p.kind === "month") return [p]
  const [y, q] = [Number(p.key.slice(0, 4)), Number(p.key.slice(6))]
  return [1, 2, 3].map((i) => monthPeriod(y, (q - 1) * 3 + i))
}

/** Choices for the period picker, newest first: this month and the 23 before it, or 8 quarters. */
export function periodChoices(kind: PeriodKind, now: Date = new Date()): ReportPeriod[] {
  const today = todayNairobi(now)
  const y = Number(today.slice(0, 4))
  const m = Number(today.slice(5, 7))
  if (kind === "month") {
    return Array.from({ length: 24 }, (_, i) => {
      const x = addMonths(y, m, -i)
      return monthPeriod(x.y, x.m)
    })
  }
  const q = Math.ceil(m / 3)
  return Array.from({ length: 8 }, (_, i) => {
    const n = y * 4 + (q - 1) - i
    return quarterPeriod(Math.floor(n / 4), (n % 4) + 1)
  })
}

/** Default period: the last complete month or quarter. */
export function defaultPeriod(kind: PeriodKind, now: Date = new Date()): ReportPeriod {
  return periodChoices(kind, now)[1]
}

/** The period a request asks for, if the report allows that kind; else the report's default. */
export function resolveReportPeriod(code: ReportCode, key: string | null | undefined, now: Date = new Date()): ReportPeriod {
  const p = parsePeriodKey(key)
  if (p && REPORTS[code].periods.includes(p.kind)) return p
  return defaultPeriod(REPORTS[code].periods[0], now)
}

/* --------------------------------------------------------- document shape */

/**
 * Cell values: kg and KES are decimal strings (exact), counts are integers,
 * shares are fractions (0.25 = 25%). Null shows as "–".
 */
export type CellKind = "text" | "kg" | "t" | "kes" | "pct" | "int" | "price"
/** A plain value takes its column's kind; { value, kind } overrides it (rows mixing units). */
export type Cell = string | number | null | { value: string | number | null; kind: CellKind }

/** The value and kind of a cell in a column. */
export function cellParts(cell: Cell, columnKind: CellKind): { value: string | number | null; kind: CellKind } {
  return cell !== null && typeof cell === "object" ? cell : { value: cell, kind: columnKind }
}

/** Display text for the PDF (Excel keeps numbers as numbers). */
export function formatCell(cell: Cell, columnKind: CellKind): string {
  const { value, kind } = cellParts(cell, columnKind)
  if (value === null || value === "") return kind === "text" ? "" : "–"
  switch (kind) {
    case "text":
      return String(value)
    case "kg":
      return formatKgValue(value)
    case "t":
      return formatTonnes(value)
    case "kes":
      return formatKes(value, { whole: true })
    case "pct":
      return formatPct(value)
    case "int":
      return formatKgValue(value)
    case "price":
      return formatFixed(value)
  }
}

export interface ReportColumn {
  header: string
  kind: CellKind
  /** Relative width in the PDF (default 1; text columns 2). */
  width?: number
}

export type ReportSection =
  | { kind: "figures"; title: string; items: { label: string; value: Cell; valueKind: CellKind; note?: string | null }[] }
  | { kind: "table"; title: string; sheet: string; columns: ReportColumn[]; rows: Cell[][]; total?: Cell[]; note?: string }
  | { kind: "text"; title: string; body: string }

export interface ReportDocument {
  code: ReportCode
  title: string
  audience: string
  period: ReportPeriod
  /** e.g. "All sites" or "MRF only" */
  scope: string
  generatedAt: Date
  generatedBy: string
  /** Share of the report's main weights that is estimated (RPT-03). */
  estimatedShare: number | null
  estimatedOf: string
  sections: ReportSection[]
}

export function reportFileName(code: ReportCode, period: ReportPeriod, format: "pdf" | "xlsx"): string {
  const slug = REPORTS[code].title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
  return `${code}-${slug}-${period.key}.${format}`
}
