/**
 * Shared rules for every operational record (requirements §7.1–7.3; DQ-01…DQ-04).
 * Pure module: used by forms, server actions and tests. Every record type builds on it.
 */
import { z } from "zod"
import { isSiteBound, type AppRole } from "@/lib/auth/roles"
import { compareDecimal, isDecimal, toDecimal } from "@/lib/decimal"
import { addDays, isDateString, todayNairobi, toNairobiDate, type DateString } from "@/lib/time"

/** Configurable maximums (§7.1). Change here; forms and server use the same values. */
export const RECORD_LIMITS = {
  truckTripMaxKg: "20000",
  memberDeliveryMaxKg: "1000",
  sortingLineMaxKg: "20000",
  /** §7.1: a price per kg above this is a warning (configurable). */
  salePriceWarnKes: "500",
  /** Hard ceiling for a price per kg, to catch typing slips. */
  salePriceMaxKes: "100000",
  /** Older than this many days: a warning for data clerks (§7.1). */
  oldDateWarnDays: 31,
} as const

export const WEIGHT_METHODS = ["weighed", "estimated"] as const
export type WeightMethod = (typeof WEIGHT_METHODS)[number]
export const WEIGHT_METHOD_LABELS: Record<WeightMethod, string> = { weighed: "Weighed", estimated: "Estimated" }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/

/* ---------------------------------------------------------------- fields */

/** A record date: real, and never in the future (Africa/Nairobi). */
export const recordDate = (label = "Date", now: () => Date = () => new Date()) =>
  z
    .string()
    .trim()
    .refine((v) => v !== "", `Enter the ${label.toLowerCase()}.`)
    .refine((v) => v === "" || isDateString(v), "Enter a real date.")
    .refine((v) => !isDateString(v) || v <= todayNairobi(now()), `The ${label.toLowerCase()} can't be in the future.`)

/** "HH:MM" (24-hour). Stored as "HH:MM:00". */
export const clockTime = (label = "Time") =>
  z
    .string()
    .trim()
    .refine((v) => v !== "", `Enter the ${label.toLowerCase()}.`)
    .refine((v) => v === "" || TIME_RE.test(v), "Enter a time like 14:30.")
    .transform((v) => v.slice(0, 5))

/** Weight in kg: > 0, at most 2 decimals, ≤ max (DQ-01, §7.1). Returns the canonical "1250.50". */
export const weightKg = (max: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/,/g, "").replace(/\s*kg$/i, ""))
    .superRefine((v, ctx) => {
      if (v === "") return void ctx.addIssue({ code: "custom", message: "Enter the weight in kg." })
      if (!isDecimal(v)) return void ctx.addIssue({ code: "custom", message: "Enter a number, with at most 2 decimals." })
      if (compareDecimal(v, 0) <= 0) return void ctx.addIssue({ code: "custom", message: "The weight must be more than 0 kg." })
      if (compareDecimal(v, max) > 0) {
        ctx.addIssue({ code: "custom", message: `The weight can't be more than ${Number(max).toLocaleString("en-KE")} kg.` })
      }
    })
    .transform((v) => (isDecimal(v) ? toDecimal(v) : v))

/** DQ-02: no default — the user must say how the weight was obtained. */
export const weightMethod = z.enum(WEIGHT_METHODS, {
  errorMap: () => ({ message: "Choose whether the weight was weighed or estimated." }),
})

export const requiredId = (message: string) => z.string().trim().regex(UUID_RE, message)

export const optionalId = (message: string) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || UUID_RE.test(v), message)

export const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .transform((v) => (v === "" ? null : v))

/* -------------------------------------------------------------- warnings */

/** A problem the user may override after confirming (DQ-03, §7.1 warnings). */
export interface RecordWarning {
  kind: "duplicate" | "old_date" | "over_capacity" | "high_price" | "over_intake"
  message: string
}

/** §7.1: dates more than 31 days back warn data clerks; supervisors and admins are not warned. */
export function oldDateWarning(date: DateString, role: AppRole, now: Date = new Date()): RecordWarning | null {
  if (role !== "data_clerk" || !isDateString(date)) return null
  if (date >= addDays(todayNairobi(now), -RECORD_LIMITS.oldDateWarnDays)) return null
  return {
    kind: "old_date",
    message: `This date is more than ${RECORD_LIMITS.oldDateWarnDays} days ago. Check it is right.`,
  }
}

/** Minutes between two "HH:MM[:SS]" times on the same day. */
export function minutesApart(a: string, b: string): number {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  return Math.abs(toMin(a) - toMin(b))
}

/* ----------------------------------------------------------- permissions */

export interface RecordOwner {
  siteId: string
  createdById: string
  createdAt: Date
  isDeleted: boolean
}

export interface Actor {
  id: string
  role: AppRole
  siteId: string | null
}

export type EditDecision = { allowed: true; needsReason: boolean } | { allowed: false; reason: string }

/** Roles that may create operational records (and so ever edit them). */
export const RECORDING_ROLES: readonly AppRole[] = ["data_clerk", "mrf_supervisor", "sys_admin"]

/**
 * §7.2 editing rules (before daily approval exists):
 * - data clerk: own records at their site, on the day they were entered (Nairobi)
 * - MRF supervisor: any record at their site
 * - system administrator: anything, with a reason
 * Deleted records can't be edited (restore first).
 */
export function canEditRecord(actor: Actor, record: RecordOwner, now: Date = new Date()): EditDecision {
  if (record.isDeleted) return { allowed: false, reason: "This record is deleted. Restore it first." }
  if (actor.role === "sys_admin") return { allowed: true, needsReason: true }
  if (isSiteBound(actor.role) && actor.siteId !== record.siteId) {
    return { allowed: false, reason: "This record belongs to another site." }
  }
  if (actor.role === "mrf_supervisor") return { allowed: true, needsReason: false }
  if (actor.role === "data_clerk") {
    if (record.createdById !== actor.id) return { allowed: false, reason: "You can only change records you entered." }
    if (toNairobiDate(record.createdAt) !== todayNairobi(now)) {
      return { allowed: false, reason: "You can only change a record on the day you entered it. Ask your supervisor." }
    }
    return { allowed: true, needsReason: false }
  }
  return { allowed: false, reason: "Your role can't change records." }
}

/** Soft delete follows the edit rules, and always needs a reason (DQ-04). */
export function canDeleteRecord(actor: Actor, record: RecordOwner, now: Date = new Date()): EditDecision {
  const d = canEditRecord(actor, record, now)
  return d.allowed ? { allowed: true, needsReason: true } : d
}

/** Only administrators restore deleted records. */
export function canRestoreRecord(actor: Actor, record: RecordOwner): boolean {
  return actor.role === "sys_admin" && record.isDeleted
}

/** The site a new record goes to: site-bound users always use their own (§7.1). */
export function siteForNewRecord(actor: Actor, chosen: string | null): string | null {
  return isSiteBound(actor.role) ? actor.siteId : chosen
}

export const reasonSchema = z
  .string()
  .trim()
  .min(5, "Give a reason of at least 5 characters.")
  .max(500, "Keep the reason under 500 characters.")

/* ------------------------------------------------------------ form state */

/** What every record server action returns to its form. */
export interface RecordFormState {
  ok: boolean
  message?: string
  fieldErrors?: Record<string, string>
  /** Warnings the user can save past with "Save anyway" (DQ-03). */
  warnings?: RecordWarning[]
  values?: Record<string, string>
  /** Set after a save, for "View" links. */
  id?: string
}
