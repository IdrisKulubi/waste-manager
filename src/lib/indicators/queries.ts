import "server-only"
import { and, asc, count, countDistinct, desc, eq, gte, inArray, lte, or, sql, type AnyColumn, type SQL } from "drizzle-orm"
import defaultDb, { type Database } from "@/db/drizzle"
import {
  buyer,
  disposal,
  intakeLoad,
  materialCategory,
  member,
  memberDelivery,
  memberPayment,
  sale,
  saleLine,
  site,
  sortingBatch,
  sortingLine,
  subCounty,
  truckTrip,
} from "@/db/schema"
import type { AppRole } from "@/lib/auth/roles"
import { addDecimal } from "@/lib/decimal"
import { notDeleted, recordScope } from "@/lib/records/query"
import {
  addWeights,
  averagePrice,
  diversionRate,
  estimatedShare,
  fillMonths,
  kgPerMember,
  monthKeys,
  monthSeriesRange,
  recoveryRate,
  ZERO_WEIGHT,
  type DashboardFilters,
  type WeightSum,
} from "./definitions"

/**
 * The indicator service (requirements §8). Every dashboard tile, chart and (P9)
 * report figure comes from here, so they can never disagree.
 *
 * Rules shared by every query:
 * - soft-deleted records are excluded (recordScope / notDeleted, DQ-04);
 * - site-bound users only see their site (recordScope, DSH-03);
 * - period = the record's business date, inclusive;
 * - site: the record's site; disposal matches either end (the site it left or the
 *   dumpsite it went to); truck trips use their destination;
 * - sub-county: the sub-county of that site; truck trips use their origin sub-county;
 * - material: only sorting, sales and member deliveries are recorded by material.
 *   With a material chosen, intake, residual, disposal and truck totals stay for all
 *   materials and the rates that mix them (recovery, diversion) are not shown.
 *
 * `db` is a parameter so tests can run the same SQL on an in-memory Postgres.
 */

export interface IndicatorScope {
  role: AppRole
  siteId: string | null
}

type Filters = Pick<DashboardFilters, "from" | "to" | "subCountyId" | "siteId" | "materialId">

/* ------------------------------------------------------------- helpers */

const NUM = (expr: SQL) => sql<string>`coalesce(${expr}, 0)::numeric(16,2)::text`

const weightSum = (kg: AnyColumn, method: AnyColumn) => ({
  kg: NUM(sql`sum(${kg})`),
  estimatedKg: NUM(sql`sum(${kg}) filter (where ${method} = 'estimated')`),
})

const between = (col: AnyColumn, f: { from: string; to: string }) => and(gte(col, f.from), lte(col, f.to))

const siteInSubCounty = (col: AnyColumn, subCountyId: string) =>
  sql`${col} in (select ${site.id} from ${site} where ${site.subCountyId} = ${subCountyId})`

/** Site and sub-county filters on one site column. */
function placeFilter(col: AnyColumn, f: Filters): SQL | undefined {
  return and(f.siteId ? eq(col, f.siteId) : undefined, f.subCountyId ? siteInSubCounty(col, f.subCountyId) : undefined)
}

/** Disposal: either the site it left or the dumpsite it went to. */
function disposalPlace(f: Filters): SQL | undefined {
  return and(
    f.siteId ? or(eq(disposal.siteId, f.siteId), eq(disposal.disposalSiteId, f.siteId)) : undefined,
    f.subCountyId ? or(siteInSubCounty(disposal.siteId, f.subCountyId), siteInSubCounty(disposal.disposalSiteId, f.subCountyId)) : undefined
  )
}

function truckPlace(f: Filters): SQL | undefined {
  return and(f.siteId ? eq(truckTrip.siteId, f.siteId) : undefined, f.subCountyId ? eq(truckTrip.originSubCountyId, f.subCountyId) : undefined)
}

const materialFilter = (col: AnyColumn, f: Filters) => (f.materialId ? eq(col, f.materialId) : undefined)

/** Recovered = recyclable or organic material (excludes residual), §8. */
const isRecovered = sql`(${materialCategory.isRecyclable} or ${materialCategory.isOrganic})`

const month = (col: AnyColumn) => sql<string>`to_char(${col}, 'YYYY-MM')`

const toWeight = (row: { kg: string; estimatedKg: string } | undefined): WeightSum => (row ? { kg: row.kg, estimatedKg: row.estimatedKg } : ZERO_WEIGHT)

/* --------------------------------------------------------- base sums (§8) */

async function receivedSum(db: Database, s: IndicatorScope, f: Filters) {
  const [r] = await db
    .select(weightSum(intakeLoad.weightKg, intakeLoad.weightMethod))
    .from(intakeLoad)
    .where(and(recordScope(s, intakeLoad), between(intakeLoad.intakeDate, f), placeFilter(intakeLoad.siteId, f)))
  return toWeight(r)
}

async function recoveredSum(db: Database, s: IndicatorScope, f: Filters) {
  const [r] = await db
    .select(weightSum(sortingLine.weightKg, sortingLine.weightMethod))
    .from(sortingLine)
    .innerJoin(sortingBatch, eq(sortingBatch.id, sortingLine.batchId))
    .innerJoin(materialCategory, eq(materialCategory.id, sortingLine.materialId))
    .where(and(recordScope(s, sortingBatch), isRecovered, between(sortingBatch.sortDate, f), placeFilter(sortingBatch.siteId, f), materialFilter(sortingLine.materialId, f)))
  return toWeight(r)
}

async function residualSum(db: Database, s: IndicatorScope, f: Filters) {
  const [r] = await db
    .select(weightSum(sortingBatch.residualKg, sortingBatch.residualMethod))
    .from(sortingBatch)
    .where(and(recordScope(s, sortingBatch), between(sortingBatch.sortDate, f), placeFilter(sortingBatch.siteId, f)))
  return toWeight(r)
}

async function soldSum(db: Database, s: IndicatorScope, f: Filters) {
  const [r] = await db
    .select({ kg: NUM(sql`sum(${saleLine.weightKg})`), revenueKes: NUM(sql`sum(${saleLine.lineTotalKes})`), sales: countDistinct(sale.id) })
    .from(saleLine)
    .innerJoin(sale, eq(sale.id, saleLine.saleId))
    .where(and(recordScope(s, sale), between(sale.saleDate, f), placeFilter(sale.siteId, f), materialFilter(saleLine.materialId, f)))
  return { kg: r?.kg ?? "0.00", revenueKes: r?.revenueKes ?? "0.00", sales: r?.sales ?? 0 }
}

async function disposedSum(db: Database, s: IndicatorScope, f: Filters) {
  const [r] = await db
    .select(weightSum(disposal.weightKg, disposal.weightMethod))
    .from(disposal)
    .where(and(recordScope(s, disposal), between(disposal.disposalDate, f), disposalPlace(f)))
  return toWeight(r)
}

async function truckSum(db: Database, s: IndicatorScope, f: Filters) {
  const [r] = await db
    .select({ ...weightSum(truckTrip.weightKg, truckTrip.weightMethod), trips: count() })
    .from(truckTrip)
    .where(and(recordScope(s, truckTrip), between(truckTrip.tripDate, f), truckPlace(f)))
  return { ...toWeight(r), trips: r?.trips ?? 0 }
}

/** Member deliveries in the period: kg and active members (≥ 1 delivery). */
async function memberDeliverySum(db: Database, s: IndicatorScope, f: Filters) {
  const [r] = await db
    .select({ ...weightSum(memberDelivery.weightKg, memberDelivery.weightMethod), activeMembers: countDistinct(memberDelivery.memberId) })
    .from(memberDelivery)
    .where(and(recordScope(s, memberDelivery), between(memberDelivery.deliveryDate, f), placeFilter(memberDelivery.siteId, f), materialFilter(memberDelivery.materialId, f)))
  return { ...toWeight(r), activeMembers: r?.activeMembers ?? 0 }
}

/**
 * Payments to members in the period. Payments are not recorded by site or material,
 * so only the period applies; site-bound users see none (they have no access to payments).
 */
async function paymentSum(db: Database, s: IndicatorScope, f: Filters) {
  if (s.role === "mrf_supervisor" || s.role === "data_clerk") return { kes: "0.00", payments: 0 }
  const [r] = await db
    .select({ kes: NUM(sql`sum(${memberPayment.amountKes})`), payments: count() })
    .from(memberPayment)
    .where(and(notDeleted(memberPayment), between(memberPayment.paymentDate, f)))
  return { kes: r?.kes ?? "0.00", payments: r?.payments ?? 0 }
}

/* ----------------------------------------------------------- the service */

export type Indicators = Awaited<ReturnType<typeof computeIndicators>>

/** Every indicator in requirements §8 for one set of filters. */
export async function computeIndicators(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const [received, recovered, residual, sold, disposed, truck, delivered, payments] = await Promise.all([
    receivedSum(db, scope, f),
    recoveredSum(db, scope, f),
    residualSum(db, scope, f),
    soldSum(db, scope, f),
    disposedSum(db, scope, f),
    truckSum(db, scope, f),
    memberDeliverySum(db, scope, f),
    paymentSum(db, scope, f),
  ])
  const byMaterial = f.materialId !== null
  return {
    received,
    recovered,
    residual,
    sold,
    disposed,
    truck,
    delivered,
    payments,
    /** True when a material is chosen: intake, residual, disposal and trucks are not split by material. */
    materialFiltered: byMaterial,
    recoveryRate: byMaterial ? null : recoveryRate(recovered.kg, received.kg),
    diversionRate: byMaterial ? null : diversionRate(recovered.kg, disposed.kg),
    /** Over the weights on the County tiles: received, recovered and disposed. */
    estimatedShare: estimatedShare(byMaterial ? recovered : addWeights(received, recovered, disposed)),
    averagePrice: averagePrice(sold.revenueKes, sold.kg),
    activeMembers: delivered.activeMembers,
    kgPerMember: kgPerMember(delivered.kg, delivered.activeMembers),
  }
}

/* ------------------------------------------------------ breakdowns (§9) */

export interface MaterialRow {
  materialId: string
  code: string
  name: string
  group: string
  kg: string
  estimatedKg: string
}

/** Recovered kg by material (County chart 2). */
export async function recoveredByMaterial(scope: IndicatorScope, f: Filters, db: Database = defaultDb): Promise<MaterialRow[]> {
  return db
    .select({
      materialId: materialCategory.id,
      code: materialCategory.code,
      name: materialCategory.name,
      group: materialCategory.group,
      ...weightSum(sortingLine.weightKg, sortingLine.weightMethod),
    })
    .from(sortingLine)
    .innerJoin(sortingBatch, eq(sortingBatch.id, sortingLine.batchId))
    .innerJoin(materialCategory, eq(materialCategory.id, sortingLine.materialId))
    .where(and(recordScope(scope, sortingBatch), isRecovered, between(sortingBatch.sortDate, f), placeFilter(sortingBatch.siteId, f), materialFilter(sortingLine.materialId, f)))
    .groupBy(materialCategory.id)
    .orderBy(asc(materialCategory.sortOrder))
}

/** kg delivered by members, by material (cooperative chart 2). */
export async function deliveredByMaterial(scope: IndicatorScope, f: Filters, db: Database = defaultDb): Promise<MaterialRow[]> {
  return db
    .select({
      materialId: materialCategory.id,
      code: materialCategory.code,
      name: materialCategory.name,
      group: materialCategory.group,
      ...weightSum(memberDelivery.weightKg, memberDelivery.weightMethod),
    })
    .from(memberDelivery)
    .innerJoin(materialCategory, eq(materialCategory.id, memberDelivery.materialId))
    .where(and(recordScope(scope, memberDelivery), between(memberDelivery.deliveryDate, f), placeFilter(memberDelivery.siteId, f), materialFilter(memberDelivery.materialId, f)))
    .groupBy(materialCategory.id)
    .orderBy(asc(materialCategory.sortOrder))
}

/** Sold kg, revenue and average price by material. */
export async function soldByMaterial(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const rows = await db
    .select({
      materialId: materialCategory.id,
      code: materialCategory.code,
      name: materialCategory.name,
      kg: NUM(sql`sum(${saleLine.weightKg})`),
      revenueKes: NUM(sql`sum(${saleLine.lineTotalKes})`),
    })
    .from(saleLine)
    .innerJoin(sale, eq(sale.id, saleLine.saleId))
    .innerJoin(materialCategory, eq(materialCategory.id, saleLine.materialId))
    .where(and(recordScope(scope, sale), between(sale.saleDate, f), placeFilter(sale.siteId, f), materialFilter(saleLine.materialId, f)))
    .groupBy(materialCategory.id)
    .orderBy(asc(materialCategory.sortOrder))
  return rows.map((r) => ({ ...r, averagePrice: averagePrice(r.revenueKes, r.kg) }))
}

/** Top buyers by revenue (cooperative table). Buyers are businesses, not personal data. */
export async function topBuyers(scope: IndicatorScope, f: Filters, limit = 10, db: Database = defaultDb) {
  return db
    .select({ buyerId: buyer.id, name: buyer.name, kg: NUM(sql`sum(${saleLine.weightKg})`), revenueKes: NUM(sql`sum(${saleLine.lineTotalKes})`), sales: countDistinct(sale.id) })
    .from(saleLine)
    .innerJoin(sale, eq(sale.id, saleLine.saleId))
    .innerJoin(buyer, eq(buyer.id, sale.buyerId))
    .where(and(recordScope(scope, sale), between(sale.saleDate, f), placeFilter(sale.siteId, f), materialFilter(saleLine.materialId, f)))
    .groupBy(buyer.id)
    .orderBy(desc(sql`sum(${saleLine.lineTotalKes})`), asc(buyer.name))
    .limit(limit)
}

/** Sold kg and revenue by material and buyer type (report R3, EPR volumes). */
export async function soldByMaterialAndBuyerType(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const rows = await db
    .select({
      code: materialCategory.code,
      name: materialCategory.name,
      buyerType: buyer.type,
      kg: NUM(sql`sum(${saleLine.weightKg})`),
      revenueKes: NUM(sql`sum(${saleLine.lineTotalKes})`),
    })
    .from(saleLine)
    .innerJoin(sale, eq(sale.id, saleLine.saleId))
    .innerJoin(buyer, eq(buyer.id, sale.buyerId))
    .innerJoin(materialCategory, eq(materialCategory.id, saleLine.materialId))
    .where(and(recordScope(scope, sale), between(sale.saleDate, f), placeFilter(sale.siteId, f), materialFilter(saleLine.materialId, f)))
    .groupBy(materialCategory.id, buyer.type)
    .orderBy(asc(materialCategory.sortOrder), asc(buyer.type))
  return rows.map((r) => ({ ...r, averagePrice: averagePrice(r.revenueKes, r.kg) }))
}

/** Truck tonnes by origin sub-county (County chart 4) and by destination site (§8). */
export async function truckBreakdowns(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const [byOrigin, byDestination] = await Promise.all([
    db
      .select({ key: subCounty.id, label: subCounty.name, ...weightSum(truckTrip.weightKg, truckTrip.weightMethod), trips: count() })
      .from(truckTrip)
      .innerJoin(subCounty, eq(subCounty.id, truckTrip.originSubCountyId))
      .where(and(recordScope(scope, truckTrip), between(truckTrip.tripDate, f), truckPlace(f)))
      .groupBy(subCounty.id)
      .orderBy(asc(subCounty.name)),
    db
      .select({ key: site.id, label: site.name, ...weightSum(truckTrip.weightKg, truckTrip.weightMethod), trips: count() })
      .from(truckTrip)
      .innerJoin(site, eq(site.id, truckTrip.siteId))
      .where(and(recordScope(scope, truckTrip), between(truckTrip.tripDate, f), truckPlace(f)))
      .groupBy(site.id)
      .orderBy(asc(site.name)),
  ])
  return { byOrigin, byDestination }
}

/** Active members (≥ 1 delivery in the period) by sex, age band and disability. */
export async function activeMembersByGroup(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const active = db
    .selectDistinct({ id: memberDelivery.memberId })
    .from(memberDelivery)
    .where(and(recordScope(scope, memberDelivery), between(memberDelivery.deliveryDate, f), placeFilter(memberDelivery.siteId, f), materialFilter(memberDelivery.materialId, f)))
  return db
    .select({ sex: member.sex, ageBand: member.ageBand, disability: member.disability, members: count() })
    .from(member)
    .where(inArray(member.id, active))
    .groupBy(member.sex, member.ageBand, member.disability)
}

/* -------------------------------------------- month-by-site summary (§9.1) */

export interface SiteMonthRow {
  month: string
  siteId: string
  siteName: string
  receivedKg: string
  recoveredKg: string
  residualKg: string
  soldKg: string
  revenueKes: string
  disposedKg: string
  estimatedKg: string
  weightKg: string
}

/**
 * One row per month and site with received, recovered, residual, sold and disposed
 * (the County table, its export, and the "tonnes by site" chart). Disposal is
 * counted at the dumpsite it went to.
 */
export async function monthlySiteSummary(scope: IndicatorScope, f: Filters, db: Database = defaultDb): Promise<SiteMonthRow[]> {
  const [received, recovered, residual, sold, disposed, sites] = await Promise.all([
    db
      .select({ month: month(intakeLoad.intakeDate), siteId: intakeLoad.siteId, ...weightSum(intakeLoad.weightKg, intakeLoad.weightMethod) })
      .from(intakeLoad)
      .where(and(recordScope(scope, intakeLoad), between(intakeLoad.intakeDate, f), placeFilter(intakeLoad.siteId, f)))
      .groupBy(sql`1`, intakeLoad.siteId),
    db
      .select({ month: month(sortingBatch.sortDate), siteId: sortingBatch.siteId, ...weightSum(sortingLine.weightKg, sortingLine.weightMethod) })
      .from(sortingLine)
      .innerJoin(sortingBatch, eq(sortingBatch.id, sortingLine.batchId))
      .innerJoin(materialCategory, eq(materialCategory.id, sortingLine.materialId))
      .where(and(recordScope(scope, sortingBatch), isRecovered, between(sortingBatch.sortDate, f), placeFilter(sortingBatch.siteId, f), materialFilter(sortingLine.materialId, f)))
      .groupBy(sql`1`, sortingBatch.siteId),
    db
      .select({ month: month(sortingBatch.sortDate), siteId: sortingBatch.siteId, ...weightSum(sortingBatch.residualKg, sortingBatch.residualMethod) })
      .from(sortingBatch)
      .where(and(recordScope(scope, sortingBatch), between(sortingBatch.sortDate, f), placeFilter(sortingBatch.siteId, f)))
      .groupBy(sql`1`, sortingBatch.siteId),
    db
      .select({ month: month(sale.saleDate), siteId: sale.siteId, kg: NUM(sql`sum(${saleLine.weightKg})`), revenueKes: NUM(sql`sum(${saleLine.lineTotalKes})`) })
      .from(saleLine)
      .innerJoin(sale, eq(sale.id, saleLine.saleId))
      .where(and(recordScope(scope, sale), between(sale.saleDate, f), placeFilter(sale.siteId, f), materialFilter(saleLine.materialId, f)))
      .groupBy(sql`1`, sale.siteId),
    db
      .select({ month: month(disposal.disposalDate), siteId: disposal.disposalSiteId, ...weightSum(disposal.weightKg, disposal.weightMethod) })
      .from(disposal)
      .where(and(recordScope(scope, disposal), between(disposal.disposalDate, f), disposalPlace(f)))
      .groupBy(sql`1`, disposal.disposalSiteId),
    db.select({ id: site.id, name: site.name }).from(site),
  ])

  const rows = new Map<string, SiteMonthRow>()
  const siteName = new Map(sites.map((x) => [x.id, x.name]))
  const row = (m: string, siteId: string) => {
    const key = `${m}|${siteId}`
    let r = rows.get(key)
    if (!r) {
      r = { month: m, siteId, siteName: siteName.get(siteId) ?? "–", receivedKg: "0.00", recoveredKg: "0.00", residualKg: "0.00", soldKg: "0.00", revenueKes: "0.00", disposedKg: "0.00", estimatedKg: "0.00", weightKg: "0.00" }
      rows.set(key, r)
    }
    return r
  }
  const addWeight = (r: SiteMonthRow, w: { kg: string; estimatedKg: string }) => {
    r.weightKg = addDecimal(r.weightKg, w.kg)
    r.estimatedKg = addDecimal(r.estimatedKg, w.estimatedKg)
  }
  for (const x of received) addWeight(Object.assign(row(x.month, x.siteId), { receivedKg: x.kg }), x)
  for (const x of recovered) addWeight(Object.assign(row(x.month, x.siteId), { recoveredKg: x.kg }), x)
  for (const x of residual) addWeight(Object.assign(row(x.month, x.siteId), { residualKg: x.kg }), x)
  for (const x of sold) Object.assign(row(x.month, x.siteId), { soldKg: x.kg, revenueKes: x.revenueKes })
  for (const x of disposed) addWeight(Object.assign(row(x.month, x.siteId), { disposedKg: x.kg }), x)

  return [...rows.values()].sort((a, b) => a.month.localeCompare(b.month) || a.siteName.localeCompare(b.siteName))
}

/* --------------------------------------------------- 12-month trend series */

/** Received, recovered and disposed per month for the 12 months ending with the period (County chart 1). */
export async function countyTrend(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const keys = monthKeys(f.to)
  const range = { ...f, ...monthSeriesRange(f.to) }
  const [received, recovered, disposed] = await Promise.all([
    db
      .select({ month: month(intakeLoad.intakeDate), ...weightSum(intakeLoad.weightKg, intakeLoad.weightMethod) })
      .from(intakeLoad)
      .where(and(recordScope(scope, intakeLoad), between(intakeLoad.intakeDate, range), placeFilter(intakeLoad.siteId, range)))
      .groupBy(sql`1`),
    db
      .select({ month: month(sortingBatch.sortDate), ...weightSum(sortingLine.weightKg, sortingLine.weightMethod) })
      .from(sortingLine)
      .innerJoin(sortingBatch, eq(sortingBatch.id, sortingLine.batchId))
      .innerJoin(materialCategory, eq(materialCategory.id, sortingLine.materialId))
      .where(and(recordScope(scope, sortingBatch), isRecovered, between(sortingBatch.sortDate, range), placeFilter(sortingBatch.siteId, range), materialFilter(sortingLine.materialId, range)))
      .groupBy(sql`1`),
    db
      .select({ month: month(disposal.disposalDate), ...weightSum(disposal.weightKg, disposal.weightMethod) })
      .from(disposal)
      .where(and(recordScope(scope, disposal), between(disposal.disposalDate, range), disposalPlace(range)))
      .groupBy(sql`1`),
  ])
  const all = [
    ...received.map((r) => ({ month: r.month, series: "received" as const, value: r.kg })),
    ...recovered.map((r) => ({ month: r.month, series: "recovered" as const, value: r.kg })),
    ...disposed.map((r) => ({ month: r.month, series: "disposed" as const, value: r.kg })),
  ]
  const weight = addWeights(...[...received, ...recovered, ...disposed].map(toWeight))
  return { range, rows: fillMonths(keys, all, ["received", "recovered", "disposed"] as const), estimatedShare: estimatedShare(weight) }
}

/** Sales revenue per month for the 12 months ending with the period (cooperative chart 1). */
export async function revenueTrend(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const keys = monthKeys(f.to)
  const range = { ...f, ...monthSeriesRange(f.to) }
  const rows = await db
    .select({ month: month(sale.saleDate), value: NUM(sql`sum(${saleLine.lineTotalKes})`) })
    .from(saleLine)
    .innerJoin(sale, eq(sale.id, saleLine.saleId))
    .where(and(recordScope(scope, sale), between(sale.saleDate, range), placeFilter(sale.siteId, range), materialFilter(saleLine.materialId, range)))
    .groupBy(sql`1`)
  return { range, rows: fillMonths(keys, rows.map((r) => ({ ...r, series: "revenue" as const })), ["revenue"] as const) }
}

/* ------------------------------------------- member table (coop admin only) */

/**
 * Members with kg delivered and payments in the period. Personal data: the caller
 * must check canSeeMemberData() first (§12.3); County officers and viewers never get here.
 */
export async function memberActivity(scope: IndicatorScope, f: Filters, db: Database = defaultDb) {
  const [deliveries, payments] = await Promise.all([
    db
      .select({ memberId: memberDelivery.memberId, kg: NUM(sql`sum(${memberDelivery.weightKg})`), valueKes: NUM(sql`sum(${memberDelivery.valueKes})`), deliveries: count() })
      .from(memberDelivery)
      .where(and(recordScope(scope, memberDelivery), between(memberDelivery.deliveryDate, f), placeFilter(memberDelivery.siteId, f), materialFilter(memberDelivery.materialId, f)))
      .groupBy(memberDelivery.memberId),
    db
      .select({ memberId: memberPayment.memberId, kes: NUM(sql`sum(${memberPayment.amountKes})`) })
      .from(memberPayment)
      .where(and(notDeleted(memberPayment), between(memberPayment.paymentDate, f)))
      .groupBy(memberPayment.memberId),
  ])
  const ids = [...new Set([...deliveries.map((d) => d.memberId), ...payments.map((p) => p.memberId)])]
  if (ids.length === 0) return []
  const people = await db.select({ id: member.id, memberNo: member.memberNo, fullName: member.fullName }).from(member).where(inArray(member.id, ids))
  const d = new Map(deliveries.map((x) => [x.memberId, x]))
  const p = new Map(payments.map((x) => [x.memberId, x]))
  return people
    .map((m) => ({
      ...m,
      kg: d.get(m.id)?.kg ?? "0.00",
      valueKes: d.get(m.id)?.valueKes ?? "0.00",
      deliveries: d.get(m.id)?.deliveries ?? 0,
      paidKes: p.get(m.id)?.kes ?? "0.00",
    }))
    .sort((a, b) => Number(b.kg) - Number(a.kg) || a.memberNo.localeCompare(b.memberNo))
}

/* ------------------------------------------------------------ filter options */

export async function loadDashboardOptions(db: Database = defaultDb) {
  const [subCounties, sites, materials] = await Promise.all([
    db.select({ value: subCounty.id, label: subCounty.name }).from(subCounty).where(eq(subCounty.active, true)).orderBy(asc(subCounty.name)),
    db.select({ value: site.id, label: site.name, type: site.type }).from(site).where(eq(site.active, true)).orderBy(asc(site.name)),
    db
      .select({ value: materialCategory.id, label: materialCategory.name, code: materialCategory.code, group: materialCategory.group })
      .from(materialCategory)
      .where(eq(materialCategory.active, true))
      .orderBy(asc(materialCategory.sortOrder)),
  ])
  return { subCounties, sites, materials }
}
