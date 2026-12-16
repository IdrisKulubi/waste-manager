import "server-only"

import { and, asc, count, desc, eq, gte, lte, or, sum, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import db from "@/db/drizzle"
import { appUser, disposal, site, truckTrip, vehicle } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import type { CurrentUser } from "@/lib/auth/session"
import type { TripOption } from "@/lib/intake/queries"
import { TRIP_PICK_DAYS } from "@/lib/intake/queries"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted, recordScope } from "@/lib/records/query"
import { normaliseTotals, weightTotalsColumns } from "@/lib/records/totals"
import { formatRegistration } from "@/lib/reference/definitions"
import { addDays, todayNairobi } from "@/lib/time"
import type { DisposalListParams } from "./definitions"

/** Disposal reads. Every query goes through disposalWhere(): site scope + not deleted. */
export function disposalWhere(user: CurrentUser, p: DisposalListParams): SQL | undefined {
  const includeDeleted = p.deleted && user.role === "sys_admin"
  return and(
    recordScope(user, disposal, { includeDeleted }),
    p.from ? gte(disposal.disposalDate, p.from) : undefined,
    p.to ? lte(disposal.disposalDate, p.to) : undefined,
    p.siteId && !isSiteBound(user.role) ? eq(disposal.siteId, p.siteId) : undefined,
    p.disposalSiteId ? eq(disposal.disposalSiteId, p.disposalSiteId) : undefined,
    p.source ? eq(disposal.source, p.source) : undefined
  )
}

const creator = alias(appUser, "creator")
const dumpsite = alias(site, "dumpsite")

const columns = {
  id: disposal.id,
  disposalDate: disposal.disposalDate,
  siteId: disposal.siteId,
  siteName: site.name,
  disposalSiteId: disposal.disposalSiteId,
  disposalSiteName: dumpsite.name,
  source: disposal.source,
  truckTripId: disposal.truckTripId,
  tripRegistration: vehicle.registration,
  tripDate: truckTrip.tripDate,
  tripArrival: truckTrip.arrivalTime,
  weightKg: disposal.weightKg,
  weightMethod: disposal.weightMethod,
  notes: disposal.notes,
  isDeleted: disposal.isDeleted,
  deletedReason: disposal.deletedReason,
  deletedAt: disposal.deletedAt,
  createdById: disposal.createdById,
  createdAt: disposal.createdAt,
  createdByName: creator.fullName,
}

/** Joins for list rows. No where: every caller adds disposalWhere() (site scope + not deleted). */
function baseSelect() {
  return db
    .select(columns)
    .from(disposal)
    .innerJoin(site, eq(site.id, disposal.siteId))
    .innerJoin(dumpsite, eq(dumpsite.id, disposal.disposalSiteId))
    .leftJoin(truckTrip, eq(truckTrip.id, disposal.truckTripId))
    .leftJoin(vehicle, eq(vehicle.id, truckTrip.vehicleId))
    .innerJoin(creator, eq(creator.id, disposal.createdById))
}

export type DisposalListRow = Awaited<ReturnType<typeof loadDisposalForExport>>[number]
const order = [desc(disposal.disposalDate), desc(disposal.createdAt)]

export async function loadDisposalPage(user: CurrentUser, p: DisposalListParams) {
  const where = disposalWhere(user, p)
  const totalsWhere = and(where, notDeleted(disposal))
  const [rows, [matched], [totals], byDumpsite] = await Promise.all([
    baseSelect().where(where).orderBy(...order).limit(PAGE_SIZE).offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(disposal).where(where),
    db.select(weightTotalsColumns(disposal)).from(disposal).where(totalsWhere),
    db
      .select({ label: dumpsite.name, count: count(), kg: sum(disposal.weightKg) })
      .from(disposal)
      .innerJoin(dumpsite, eq(dumpsite.id, disposal.disposalSiteId))
      .where(totalsWhere)
      .groupBy(dumpsite.name)
      .orderBy(asc(dumpsite.name)),
  ])
  return {
    rows,
    matched: matched?.n ?? 0,
    totals: normaliseTotals(totals),
    byDumpsite: byDumpsite.map((r) => ({ ...r, kg: r.kg ?? "0" })),
  }
}

export const EXPORT_MAX_ROWS = 50_000
export async function loadDisposalForExport(user: CurrentUser, p: DisposalListParams) {
  return baseSelect()
    .where(disposalWhere(user, { ...p, deleted: false }))
    .orderBy(...order)
    .limit(EXPORT_MAX_ROWS)
}

export async function loadDisposal(user: CurrentUser, id: string) {
  const [row] = await baseSelect()
    .where(and(eq(disposal.id, id), recordScope(user, disposal, { includeDeleted: user.role === "sys_admin" })))
    .limit(1)
  return row ?? null
}

/** Recent trips the user can see whose destination is a dumpsite (optional link, DSP-01). */
export async function loadDisposalTripOptions(user: CurrentUser, keepTripId: string | null = null): Promise<TripOption[]> {
  const since = addDays(todayNairobi(), -TRIP_PICK_DAYS)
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
        eq(site.type, "dumpsite"),
        or(gte(truckTrip.tripDate, since), keepTripId ? eq(truckTrip.id, keepTripId) : undefined)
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
