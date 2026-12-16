/**
 * Disposal (DSP-01, DSP-02). Pure module shared by the form, actions and tests.
 */
import { z } from "zod"
import { parseBaseParams, readEnum, readId, type BaseListParams, type RawParams } from "@/lib/records/list-params"
import {
  optionalId,
  optionalText,
  RECORD_LIMITS,
  recordDate,
  requiredId,
  weightKg,
  weightMethod,
  type RecordWarning,
} from "@/lib/records/rules"

export const DISPOSAL_SOURCES = ["mrf_residual", "direct_truck", "other"] as const
export type DisposalSource = (typeof DISPOSAL_SOURCES)[number]
export const DISPOSAL_SOURCE_LABELS: Record<DisposalSource, string> = {
  mrf_residual: "MRF residual",
  direct_truck: "Direct truck load",
  other: "Other",
}

export const DISPOSAL_FIELDS = [
  "disposalDate",
  "siteId",
  "disposalSiteId",
  "source",
  "truckTripId",
  "weightKg",
  "weightMethod",
  "notes",
  "reason",
] as const

export const disposalSchema = (now: () => Date = () => new Date()) =>
  z.object({
    disposalDate: recordDate("Date", now),
    /** The site the record belongs to (site-bound users: their own). */
    siteId: requiredId("Choose the site this record belongs to."),
    disposalSiteId: requiredId("Choose the dumpsite."),
    source: z.enum(DISPOSAL_SOURCES, { errorMap: () => ({ message: "Choose what was disposed." }) }),
    truckTripId: optionalId("Choose a truck trip from the list."),
    weightKg: weightKg(RECORD_LIMITS.truckTripMaxKg),
    weightMethod,
    notes: optionalText(1000, "Notes"),
  })

export type DisposalInput = z.output<ReturnType<typeof disposalSchema>>

export interface DisposalLike {
  id: string
  disposalSiteId: string
  disposalDate: string
  weightKg: string
  source: string
}

/** §7.3: same disposal site + date + weight + source. */
export function findDuplicateDisposals<T extends DisposalLike>(input: Omit<DisposalLike, "id"> & { id?: string | null }, existing: T[]): T[] {
  return existing.filter(
    (d) =>
      d.id !== input.id &&
      d.disposalSiteId === input.disposalSiteId &&
      d.disposalDate === input.disposalDate &&
      d.source === input.source &&
      Number(d.weightKg) === Number(input.weightKg)
  )
}

export function disposalDuplicateWarning(count: number): RecordWarning | null {
  return count === 0
    ? null
    : { kind: "duplicate", message: "A disposal with the same dumpsite, date, source and weight is already recorded. Is this the same one?" }
}

export interface DisposalListParams extends BaseListParams {
  disposalSiteId: string | null
  source: DisposalSource | null
}

export function parseDisposalParams(params: RawParams): DisposalListParams {
  return { ...parseBaseParams(params), disposalSiteId: readId(params, "dumpsite"), source: readEnum(params, "source", DISPOSAL_SOURCES) }
}

export function disposalParamsToQuery(p: DisposalListParams) {
  return { from: p.from, to: p.to, site: p.siteId, dumpsite: p.disposalSiteId, source: p.source, deleted: p.deleted }
}
