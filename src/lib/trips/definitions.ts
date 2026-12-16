/**
 * Truck log (TRK-01…TRK-04). Pure module: form, server action and tests share it.
 */
import { z } from "zod"
import { compareDecimal } from "@/lib/decimal"
import { formatKg } from "@/lib/format"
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

export const LOAD_TYPES = ["mixed", "sorted", "residual"] as const
export type LoadType = (typeof LOAD_TYPES)[number]
export const LOAD_TYPE_LABELS: Record<LoadType, string> = {
  mixed: "Mixed waste",
  sorted: "Sorted recyclables",
  residual: "Residual",
}

/** TRK-03: arrivals this close together look like the same trip. */
export const DUPLICATE_WINDOW_MINUTES = 30

export const TRIP_FIELDS = [
  "tripDate",
  "arrivalTime",
  "vehicleId",
  "driverName",
  "originSubCountyId",
  "originWardId",
  "siteId",
  "loadType",
  "weightKg",
  "weightMethod",
  "notes",
  "reason",
] as const

export const truckTripSchema = (now: () => Date = () => new Date()) =>
  z.object({
    tripDate: recordDate("Date", now),
    arrivalTime: clockTime("Arrival time"),
    vehicleId: requiredId("Choose the vehicle."),
    driverName: optionalText(100, "Driver name"),
    originSubCountyId: requiredId("Choose where the waste came from."),
    originWardId: optionalId("Choose a ward from the list."),
    /** Destination. Site-bound users' own site is filled in on the server. */
    siteId: requiredId("Choose the destination site."),
    loadType: z.enum(LOAD_TYPES, { errorMap: () => ({ message: "Choose the load type." }) }),
    weightKg: weightKg(RECORD_LIMITS.truckTripMaxKg),
    weightMethod,
    notes: optionalText(1000, "Notes"),
  })

export type TruckTripInput = z.output<ReturnType<typeof truckTripSchema>>

/* -------------------------------------------------------------- warnings */

export interface TripLike {
  id: string
  vehicleId: string
  siteId: string
  tripDate: string
  arrivalTime: string
}

/** TRK-03 / §7.3: same vehicle + destination + date, arriving within 30 minutes. */
export function findDuplicateTrips<T extends TripLike>(input: Omit<TripLike, "id"> & { id?: string | null }, existing: T[]): T[] {
  return existing.filter(
    (t) =>
      t.id !== input.id &&
      t.vehicleId === input.vehicleId &&
      t.siteId === input.siteId &&
      t.tripDate === input.tripDate &&
      minutesApart(t.arrivalTime, input.arrivalTime) <= DUPLICATE_WINDOW_MINUTES
  )
}

export function duplicateWarning(matches: { arrivalTime: string }[]): RecordWarning | null {
  if (matches.length === 0) return null
  const times = matches.map((m) => m.arrivalTime.slice(0, 5)).join(", ")
  return {
    kind: "duplicate",
    message: `This vehicle already has a trip to this site on this date at ${times}. Is this the same trip?`,
  }
}

/** §7.1: above the vehicle's capacity is a warning, not an error. */
export function capacityWarning(weight: string, capacityKg: string | null): RecordWarning | null {
  if (!capacityKg || compareDecimal(weight, capacityKg) <= 0) return null
  return {
    kind: "over_capacity",
    message: `${formatKg(weight)} is more than this vehicle's capacity of ${formatKg(capacityKg)}.`,
  }
}

/* ----------------------------------------------------------- list params */

export interface TripListParams extends BaseListParams {
  vehicleId: string | null
  subCountyId: string | null
  loadType: LoadType | null
}

export function parseTripParams(params: RawParams): TripListParams {
  return {
    ...parseBaseParams(params),
    vehicleId: readId(params, "vehicle"),
    subCountyId: readId(params, "subcounty"),
    loadType: readEnum(params, "load", LOAD_TYPES),
  }
}

export function tripParamsToQuery(p: TripListParams) {
  return {
    from: p.from,
    to: p.to,
    site: p.siteId,
    vehicle: p.vehicleId,
    subcounty: p.subCountyId,
    load: p.loadType,
    deleted: p.deleted,
  }
}
