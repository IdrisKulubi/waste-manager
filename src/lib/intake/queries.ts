import "server-only"

import { and, asc, count, desc, eq, gte, isNotNull, lte, notInArray, or, sum, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import db from "@/db/drizzle"
import { appUser, intakeLoad, site, truckTrip, vehicle } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import type { CurrentUser } from "@/lib/auth/session"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted, recordScope } from "@/lib/records/query"
import { normaliseTotals, weightTotalsColumns } from "@/lib/records/totals"
import { formatRegistration } from "@/lib/reference/definitions"
import { addDays, todayNairobi } from "@/lib/time"
import type { IntakeListParams } from "./definitions"

/** Intake reads. Every query goes through intakeWhere(): site scope + not deleted. */
export function intakeWhere(user: CurrentUser, p: IntakeListParams): SQL | undefined {
  const includeDeleted = p.deleted && user.role === "sys_admin"
  return and(
    recordScope(user, intakeLoad, { includeDeleted }),
    p.from ? gte(intakeLoad.intakeDate, p.from) : undefined,
    p.to ? lte(intakeLoad.intakeDate, p.to) : undefined,
    p.siteId && !isSiteBound(user.role) ? eq(intakeLoad.siteId, p.siteId) : undefined,
    p.route ? eq(intakeLoad.route, p.route) : undefined,
    p.sourceType ? eq(intakeLoad.sourceType, p.sourceType) : undefined,
    p.originSiteId ? eq(intakeLoad.originSiteId, p.originSiteId) : undefined
  )
}

const creator = alias(appUser, "creator")
const origin = alias(site, "origin")

const columns = {
  id: intakeLoad.id,
  intakeDate: intakeLoad.intakeDate,
  intakeTime: intakeLoad.intakeTime,
  siteId: intakeLoad.siteId,
  siteName: site.name,
  route: intakeLoad.route,
  sourceType: intakeLoad.sourceType,
  truckTripId: intakeLoad.truckTripId,
  tripRegistration: vehicle.registration,
  tripDate: truckTrip.tripDate,
  tripArrival: truckTrip.arrivalTime,
  originSiteId: intakeLoad.originSiteId,
  originName: origin.name,
  weightKg: intakeLoad.weightKg,
  weightMethod: intakeLoad.weightMethod,
  notes: intakeLoad.notes,
  isDeleted: intakeLoad.isDeleted,
  deletedReason: intakeLoad.deletedReason,
  deletedAt: intakeLoad.deletedAt,
  createdById: intakeLoad.createdById,
  createdAt: intakeLoad.createdAt,
  createdByName: creator.fullName,
}

/** Joins for list rows. No where: every caller adds intakeWhere() (site scope + not deleted). */
function baseSelect() {
  return db
    .select(columns)
    .from(intakeLoad)
    .innerJoin(site, eq(site.id, intakeLoad.siteId))
    .leftJoin(origin, eq(origin.id, intakeLoad.originSiteId))
    .leftJoin(truckTrip, eq(truckTrip.id, intakeLoad.truckTripId))
    .leftJoin(vehicle, eq(vehicle.id, truckTrip.vehicleId))
    .innerJoin(creator, eq(creator.id, intakeLoad.createdById))
}

export type IntakeListRow = Awaited<ReturnType<typeof loadIntakeForExport>>[number]
const order = [desc(intakeLoad.intakeDate), desc(intakeLoad.intakeTime), desc(intakeLoad.createdAt)]

export async function loadIntakePage(user: CurrentUser, p: IntakeListParams) {
  const where = intakeWhere(user, p)
  const totalsWhere = and(where, notDeleted(intakeLoad))
  const [rows, [matched], [totals], byRoute] = await Promise.all([
    baseSelect().where(where).orderBy(...order).limit(PAGE_SIZE).offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(intakeLoad).where(where),
    db.select(weightTotalsColumns(intakeLoad)).from(intakeLoad).where(totalsWhere),
    db
      .select({ route: intakeLoad.route, count: count(), kg: sum(intakeLoad.weightKg) })
      .from(intakeLoad)
      .where(totalsWhere)
      .groupBy(intakeLoad.route)
      .orderBy(asc(intakeLoad.route)),
  ])
  return {
    rows,
    matched: matched?.n ?? 0,
    totals: normaliseTotals(totals),
    byRoute: byRoute.map((r) => ({ ...r, kg: r.kg ?? "0" })),
  }
}

export const EXPORT_MAX_ROWS = 50_000
export async function loadIntakeForExport(user: CurrentUser, p: IntakeListParams) {
  return baseSelect()
    .where(intakeWhere(user, { ...p, deleted: false }))
    .orderBy(...order)
    .limit(EXPORT_MAX_ROWS)
}

export async function loadIntake(user: CurrentUser, id: string) {
  const [row] = await baseSelect()
    .where(and(eq(intakeLoad.id, id), recordScope(user, intakeLoad, { includeDeleted: user.role === "sys_admin" })))
    .limit(1)
  return row ?? null
}

export interface TripOption {
  value: string
  label: string
  siteId: string
  tripDate: string
  arrivalTime: string
  weightKg: string
  weightMethod: "weighed" | "estimated"
}

/** How far back the trip pickers look. */
export const TRIP_PICK_DAYS = 14

/**
 * INT-02: trips the user may link to an intake: destination is an MRF they can see,
 * not deleted, recent, and not already received by another intake (except `keepTripId`).
 */
export async function loadIntakeTripOptions(user: CurrentUser, keepTripId: string | null = null): Promise<TripOption[]> {
  const since = addDays(todayNairobi(), -TRIP_PICK_DAYS)
  const linked = db
    .select({ id: intakeLoad.truckTripId })
    .from(intakeLoad)
    .where(and(notDeleted(intakeLoad), isNotNull(intakeLoad.truckTripId)))
  const rows = await db
    .select({
      id: truckTrip.id,
      siteId: truckTrip.siteId,
      tripDate: truckTrip.tripDate,
      arrivalTime: truckTrip.arrivalTime,
      weightKg: truckTrip.weightKg,
      weightMethod: truckTrip.weightMethod,
      reg: vehicle.registration,
    })
    .from(truckTrip)
    .innerJoin(vehicle, eq(vehicle.id, truckTrip.vehicleId))
    .innerJoin(site, eq(site.id, truckTrip.siteId))
    .where(
      and(
        recordScope(user, truckTrip),
        eq(site.type, "mrf"),
        or(
          and(gte(truckTrip.tripDate, since), notDeleted(truckTrip), notInArray(truckTrip.id, linked)),
          keepTripId ? eq(truckTrip.id, keepTripId) : undefined
        )
      )
    )
    .orderBy(desc(truckTrip.tripDate), desc(truckTrip.arrivalTime))
    .limit(200)
  return rows.map((r) => ({
    value: r.id,
    label: `${formatRegistration(r.reg)} · ${r.tripDate.split("-").reverse().join("/")} ${r.arrivalTime.slice(0, 5)} · ${Number(r.weightKg).toLocaleString("en-KE")} kg`,
    siteId: r.siteId,
    tripDate: r.tripDate,
    arrivalTime: r.arrivalTime.slice(0, 5),
    weightKg: r.weightKg,
    weightMethod: r.weightMethod,
  }))
}

export async function loadSitesByType() {
  const rows = await db.select({ value: site.id, label: site.name, type: site.type, active: site.active }).from(site).orderBy(asc(site.name))
  return {
    mrfs: rows.filter((r) => r.type === "mrf"),
    dumpsites: rows.filter((r) => r.type === "dumpsite"),
    all: rows,
  }
}
