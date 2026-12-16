import "server-only"

import { and, asc, count, desc, eq, gte, lte, sql, sum, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import db from "@/db/drizzle"
import { appUser, site, subCounty, truckTrip, vehicle, ward } from "@/db/schema"
import type { CurrentUser } from "@/lib/auth/session"
import { isSiteBound } from "@/lib/auth/roles"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted, recordScope } from "@/lib/records/query"
import { formatRegistration } from "@/lib/reference/definitions"
import type { TripListParams } from "./definitions"

/**
 * Truck-trip reads. Every query goes through tripWhere(), which applies the user's
 * site scope and excludes soft-deleted rows (unless an admin asks for them).
 */

export function tripWhere(user: CurrentUser, p: TripListParams): SQL | undefined {
  const includeDeleted = p.deleted && user.role === "sys_admin"
  return and(
    recordScope(user, truckTrip, { includeDeleted }),
    p.from ? gte(truckTrip.tripDate, p.from) : undefined,
    p.to ? lte(truckTrip.tripDate, p.to) : undefined,
    p.siteId && !isSiteBound(user.role) ? eq(truckTrip.siteId, p.siteId) : undefined,
    p.vehicleId ? eq(truckTrip.vehicleId, p.vehicleId) : undefined,
    p.subCountyId ? eq(truckTrip.originSubCountyId, p.subCountyId) : undefined,
    p.loadType ? eq(truckTrip.loadType, p.loadType) : undefined
  )
}

const creator = alias(appUser, "creator")

const listColumns = {
  id: truckTrip.id,
  tripDate: truckTrip.tripDate,
  arrivalTime: truckTrip.arrivalTime,
  vehicleId: truckTrip.vehicleId,
  registration: vehicle.registration,
  driverName: truckTrip.driverName,
  subCountyName: subCounty.name,
  wardName: ward.name,
  siteId: truckTrip.siteId,
  siteName: site.name,
  loadType: truckTrip.loadType,
  weightKg: truckTrip.weightKg,
  weightMethod: truckTrip.weightMethod,
  notes: truckTrip.notes,
  isDeleted: truckTrip.isDeleted,
  deletedReason: truckTrip.deletedReason,
  createdAt: truckTrip.createdAt,
  createdByName: creator.fullName,
}

/** Joins for list rows. No where: every caller adds tripWhere() (site scope + not deleted). */
function baseSelect() {
  return db
    .select(listColumns)
    .from(truckTrip)
    .innerJoin(vehicle, eq(vehicle.id, truckTrip.vehicleId))
    .innerJoin(subCounty, eq(subCounty.id, truckTrip.originSubCountyId))
    .leftJoin(ward, eq(ward.id, truckTrip.originWardId))
    .innerJoin(site, eq(site.id, truckTrip.siteId))
    .innerJoin(creator, eq(creator.id, truckTrip.createdById))
}

export type TripRow = Awaited<ReturnType<typeof loadTripPage>>["rows"][number]

const order = [desc(truckTrip.tripDate), desc(truckTrip.arrivalTime), desc(truckTrip.createdAt)]

const weighedSum = sql<string>`coalesce(sum(${truckTrip.weightKg}) filter (where ${truckTrip.weightMethod} = 'weighed'), 0)`
const estimatedSum = sql<string>`coalesce(sum(${truckTrip.weightKg}) filter (where ${truckTrip.weightMethod} = 'estimated'), 0)`

/** One page of trips plus totals over *all* matching (non-deleted) trips (TRK-02, TRK-04). */
export async function loadTripPage(user: CurrentUser, p: TripListParams) {
  const where = tripWhere(user, p)
  // Totals never include deleted rows, even when an admin is viewing them (DQ-04).
  const totalsWhere = and(where, notDeleted(truckTrip))
  const [rows, [matched], [totals], byVehicle, byDay] = await Promise.all([
    baseSelect()
      .where(where)
      .orderBy(...order)
      .limit(PAGE_SIZE)
      .offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(truckTrip).where(where),
    db
      .select({ trips: count(), kg: sum(truckTrip.weightKg), weighedKg: weighedSum, estimatedKg: estimatedSum })
      .from(truckTrip)
      .where(totalsWhere),
    db
      .select({ label: vehicle.registration, trips: count(), kg: sum(truckTrip.weightKg) })
      .from(truckTrip)
      .innerJoin(vehicle, eq(vehicle.id, truckTrip.vehicleId))
      .where(totalsWhere)
      .groupBy(vehicle.registration)
      .orderBy(desc(sum(truckTrip.weightKg))),
    db
      .select({ label: truckTrip.tripDate, trips: count(), kg: sum(truckTrip.weightKg) })
      .from(truckTrip)
      .where(totalsWhere)
      .groupBy(truckTrip.tripDate)
      .orderBy(desc(truckTrip.tripDate))
      .limit(31),
  ])

  return {
    rows,
    matched: matched?.n ?? 0,
    totals: {
      trips: totals?.trips ?? 0,
      kg: totals?.kg ?? "0",
      weighedKg: totals?.weighedKg ?? "0",
      estimatedKg: totals?.estimatedKg ?? "0",
    },
    byVehicle: byVehicle.map((r) => ({ ...r, label: formatRegistration(r.label), kg: r.kg ?? "0" })),
    byDay: byDay.map((r) => ({ ...r, kg: r.kg ?? "0" })),
  }
}

/** Every matching trip, for export (same filter as the list, no paging). Capped for safety. */
export const EXPORT_MAX_ROWS = 50_000
export async function loadTripsForExport(user: CurrentUser, p: TripListParams) {
  return baseSelect()
    .where(and(tripWhere(user, { ...p, deleted: false })))
    .orderBy(...order)
    .limit(EXPORT_MAX_ROWS)
}

/** One trip with everything the detail page shows, or null if the user may not see it. */
export async function loadTrip(user: CurrentUser, id: string) {
  const includeDeleted = user.role === "sys_admin"
  const [row] = await db
    .select({
      ...listColumns,
      originSubCountyId: truckTrip.originSubCountyId,
      originWardId: truckTrip.originWardId,
      capacityKg: vehicle.capacityKg,
      createdById: truckTrip.createdById,
      updatedAt: truckTrip.updatedAt,
      deletedAt: truckTrip.deletedAt,
    })
    .from(truckTrip)
    .innerJoin(vehicle, eq(vehicle.id, truckTrip.vehicleId))
    .innerJoin(subCounty, eq(subCounty.id, truckTrip.originSubCountyId))
    .leftJoin(ward, eq(ward.id, truckTrip.originWardId))
    .innerJoin(site, eq(site.id, truckTrip.siteId))
    .innerJoin(creator, eq(creator.id, truckTrip.createdById))
    .where(and(eq(truckTrip.id, id), recordScope(user, truckTrip, { includeDeleted })))
    .limit(1)
  return row ?? null
}

export interface TripFormOptions {
  vehicles: { value: string; label: string; capacityKg: string | null }[]
  subCounties: { value: string; label: string }[]
  wards: { value: string; label: string; subCountyId: string }[]
  sites: { value: string; label: string }[]
}

/** Active reference items for the form; `keep` adds inactive ones a record already uses. */
export async function loadTripFormOptions(keep: { vehicleId?: string; siteId?: string } = {}): Promise<TripFormOptions> {
  const [vehicles, subCounties, wards, sites] = await Promise.all([
    db
      .select({ id: vehicle.id, reg: vehicle.registration, cap: vehicle.capacityKg, active: vehicle.active })
      .from(vehicle)
      .orderBy(asc(vehicle.registration)),
    db.select({ id: subCounty.id, name: subCounty.name, active: subCounty.active }).from(subCounty).orderBy(asc(subCounty.name)),
    db
      .select({ id: ward.id, name: ward.name, subCountyId: ward.subCountyId, active: ward.active })
      .from(ward)
      .orderBy(asc(ward.name)),
    db.select({ id: site.id, name: site.name, active: site.active }).from(site).orderBy(asc(site.name)),
  ])
  return {
    vehicles: vehicles
      .filter((v) => v.active || v.id === keep.vehicleId)
      .map((v) => ({ value: v.id, label: formatRegistration(v.reg), capacityKg: v.cap })),
    subCounties: subCounties.filter((s) => s.active).map((s) => ({ value: s.id, label: s.name })),
    wards: wards.filter((w) => w.active).map((w) => ({ value: w.id, label: w.name, subCountyId: w.subCountyId })),
    sites: sites.filter((s) => s.active || s.id === keep.siteId).map((s) => ({ value: s.id, label: s.name })),
  }
}

/** Filter pick-lists for the list page (includes inactive items, which old trips may use). */
export async function loadTripFilterOptions() {
  const [vehicles, subCounties, sites] = await Promise.all([
    db.select({ value: vehicle.id, reg: vehicle.registration }).from(vehicle).orderBy(asc(vehicle.registration)),
    db.select({ value: subCounty.id, label: subCounty.name }).from(subCounty).orderBy(asc(subCounty.name)),
    db.select({ value: site.id, label: site.name }).from(site).orderBy(asc(site.name)),
  ])
  return {
    vehicles: vehicles.map((v) => ({ value: v.value, label: formatRegistration(v.reg) })),
    subCounties,
    sites,
  }
}
