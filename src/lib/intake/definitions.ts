/**
 * MRF intake (INT-01…INT-03). Pure module shared by the form, actions and tests.
 */
import { z } from "zod"
import { parseBaseParams, readEnum, readId, type BaseListParams, type RawParams } from "@/lib/records/list-params"
import {
  clockTime,
  minutesApart,
  optionalId,
  optionalText,
  RECORD_LIMITS,
  recordDate,
  requiredId,
  weightKg,
  weightMethod,
  type RecordWarning,
} from "@/lib/records/rules"

export const INTAKE_ROUTES = ["A", "B"] as const
export type IntakeRoute = (typeof INTAKE_ROUTES)[number]
export const INTAKE_ROUTE_LABELS: Record<IntakeRoute, string> = {
  A: "Route A · mixed truck load",
  B: "Route B · from a dumpsite",
}
export const INTAKE_ROUTE_SHORT: Record<IntakeRoute, string> = { A: "A", B: "B" }

export const INTAKE_SOURCES = ["truck_trip", "member_delivery", "other"] as const
export type IntakeSource = (typeof INTAKE_SOURCES)[number]
export const INTAKE_SOURCE_LABELS: Record<IntakeSource, string> = {
  truck_trip: "Truck trip",
  member_delivery: "Member deliveries",
  other: "Other",
}

export const INTAKE_DUPLICATE_WINDOW_MINUTES = 30

export const INTAKE_FIELDS = [
  "intakeDate",
  "intakeTime",
  "siteId",
  "route",
  "sourceType",
  "truckTripId",
  "originSiteId",
  "weightKg",
  "weightMethod",
  "notes",
  "reason",
] as const

export const intakeSchema = (now: () => Date = () => new Date()) =>
  z
    .object({
      intakeDate: recordDate("Date", now),
      intakeTime: clockTime("Time"),
      siteId: requiredId("Choose the MRF that received the load."),
      route: z.enum(INTAKE_ROUTES, { errorMap: () => ({ message: "Choose route A or B." }) }),
      sourceType: z.enum(INTAKE_SOURCES, { errorMap: () => ({ message: "Choose where the load came from." }) }),
      truckTripId: optionalId("Choose a truck trip from the list."),
      originSiteId: optionalId("Choose a dumpsite from the list."),
      weightKg: weightKg(RECORD_LIMITS.truckTripMaxKg),
      weightMethod,
      notes: optionalText(1000, "Notes"),
    })
    .superRefine((v, ctx) => {
      // §7.1: route B needs the dumpsite it came from.
      if (v.route === "B" && !v.originSiteId) {
        ctx.addIssue({ code: "custom", path: ["originSiteId"], message: "Route B needs the dumpsite the load came from." })
      }
      if (v.sourceType === "truck_trip" && !v.truckTripId) {
        ctx.addIssue({ code: "custom", path: ["truckTripId"], message: "Choose the truck trip this load came on." })
      }
    })
    .transform((v) => ({
      ...v,
      // Only route B has an origin dumpsite; only a "truck trip" source links a trip.
      originSiteId: v.route === "B" ? v.originSiteId : null,
      truckTripId: v.sourceType === "truck_trip" ? v.truckTripId : null,
    }))

export type IntakeInput = z.output<ReturnType<typeof intakeSchema>>

export interface IntakeLike {
  id: string
  siteId: string
  intakeDate: string
  intakeTime: string
  weightKg: string
  route: string
}

/** §7.3: same site + date + weight + route within 30 minutes. */
export function findDuplicateIntakes<T extends IntakeLike>(input: Omit<IntakeLike, "id"> & { id?: string | null }, existing: T[]): T[] {
  return existing.filter(
    (t) =>
      t.id !== input.id &&
      t.siteId === input.siteId &&
      t.intakeDate === input.intakeDate &&
      t.route === input.route &&
      Number(t.weightKg) === Number(input.weightKg) &&
      minutesApart(t.intakeTime, input.intakeTime) <= INTAKE_DUPLICATE_WINDOW_MINUTES
  )
}

export function intakeDuplicateWarning(matches: { intakeTime: string }[]): RecordWarning | null {
  if (matches.length === 0) return null
  const times = matches.map((m) => m.intakeTime.slice(0, 5)).join(", ")
  return {
    kind: "duplicate",
    message: `A load with the same weight and route was already received at ${times} on this date. Is this the same load?`,
  }
}

export interface IntakeListParams extends BaseListParams {
  route: IntakeRoute | null
  sourceType: IntakeSource | null
  originSiteId: string | null
}

export function parseIntakeParams(params: RawParams): IntakeListParams {
  return {
    ...parseBaseParams(params),
    route: readEnum(params, "route", INTAKE_ROUTES),
    sourceType: readEnum(params, "source", INTAKE_SOURCES),
    originSiteId: readId(params, "origin"),
  }
}

export function intakeParamsToQuery(p: IntakeListParams) {
  return { from: p.from, to: p.to, site: p.siteId, route: p.route, source: p.sourceType, origin: p.originSiteId, deleted: p.deleted }
}
