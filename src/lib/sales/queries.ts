import "server-only"

import { and, asc, count, desc, eq, exists, gte, lte, sql, sum, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import db from "@/db/drizzle"
import { appUser, buyer, materialCategory, sale, saleLine, site } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import type { CurrentUser } from "@/lib/auth/session"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted, recordScope } from "@/lib/records/query"
import type { SaleListParams } from "./definitions"

/** Sale reads. Sale queries go through saleWhere(); line queries join a scoped sale. */
export function saleWhere(user: CurrentUser, p: SaleListParams): SQL | undefined {
  const includeDeleted = p.deleted && user.role === "sys_admin"
  return and(
    recordScope(user, sale, { includeDeleted }),
    p.from ? gte(sale.saleDate, p.from) : undefined,
    p.to ? lte(sale.saleDate, p.to) : undefined,
    p.siteId && !isSiteBound(user.role) ? eq(sale.siteId, p.siteId) : undefined,
    p.buyerId ? eq(sale.buyerId, p.buyerId) : undefined,
    p.paymentStatus ? eq(sale.paymentStatus, p.paymentStatus) : undefined,
    p.materialId
      ? exists(
          db
            .select({ one: sql`1` })
            .from(saleLine)
            .where(and(eq(saleLine.saleId, sale.id), eq(saleLine.materialId, p.materialId)))
        )
      : undefined
  )
}

const creator = alias(appUser, "creator")
const soldKg = sql<string>`coalesce((select sum(${saleLine.weightKg}) from ${saleLine} where ${saleLine.saleId} = ${sale.id}), 0)`
const lineCount = sql<number>`(select count(*)::int from ${saleLine} where ${saleLine.saleId} = ${sale.id})`

const columns = {
  id: sale.id,
  saleDate: sale.saleDate,
  siteId: sale.siteId,
  siteName: site.name,
  buyerId: sale.buyerId,
  buyerName: buyer.name,
  referenceNo: sale.referenceNo,
  paymentStatus: sale.paymentStatus,
  paymentMethod: sale.paymentMethod,
  totalKes: sale.totalKes,
  soldKg,
  lineCount,
  notes: sale.notes,
  isDeleted: sale.isDeleted,
  deletedReason: sale.deletedReason,
  deletedAt: sale.deletedAt,
  createdById: sale.createdById,
  createdAt: sale.createdAt,
  createdByName: creator.fullName,
}

/** Joins for sale rows. No where: every caller adds saleWhere() (site scope + not deleted). */
function baseSelect() {
  return db
    .select(columns)
    .from(sale)
    .innerJoin(site, eq(site.id, sale.siteId))
    .innerJoin(buyer, eq(buyer.id, sale.buyerId))
    .innerJoin(creator, eq(creator.id, sale.createdById))
}

export type SaleListRow = Awaited<ReturnType<typeof loadSalesForExport>>[number]
const order = [desc(sale.saleDate), desc(sale.createdAt)]

export async function loadSalePage(user: CurrentUser, p: SaleListParams) {
  const where = saleWhere(user, p)
  const totalsWhere = and(where, notDeleted(sale))
  const [rows, [matched], [totals], [kgTotals], byMaterial, byBuyer] = await Promise.all([
    baseSelect().where(where).orderBy(...order).limit(PAGE_SIZE).offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(sale).where(where),
    db
      .select({
        sales: count(),
        kes: sum(sale.totalKes),
        pendingKes: sql<string>`coalesce(sum(${sale.totalKes}) filter (where ${sale.paymentStatus} = 'pending'), 0)`,
      })
      .from(sale)
      .where(totalsWhere),
    db.select({ kg: sum(saleLine.weightKg) }).from(saleLine).innerJoin(sale, eq(sale.id, saleLine.saleId)).where(totalsWhere),
    db
      .select({ label: materialCategory.name, count: count(), kg: sum(saleLine.weightKg), kes: sum(saleLine.lineTotalKes) })
      .from(saleLine)
      .innerJoin(sale, eq(sale.id, saleLine.saleId))
      .innerJoin(materialCategory, eq(materialCategory.id, saleLine.materialId))
      .where(totalsWhere)
      .groupBy(materialCategory.name, materialCategory.sortOrder)
      .orderBy(asc(materialCategory.sortOrder)),
    db
      .select({ label: buyer.name, count: count(), kes: sum(sale.totalKes) })
      .from(sale)
      .innerJoin(buyer, eq(buyer.id, sale.buyerId))
      .where(totalsWhere)
      .groupBy(buyer.name)
      .orderBy(desc(sum(sale.totalKes))),
  ])
  return {
    rows,
    matched: matched?.n ?? 0,
    totals: { sales: totals?.sales ?? 0, kes: totals?.kes ?? "0", pendingKes: totals?.pendingKes ?? "0", kg: kgTotals?.kg ?? "0" },
    byMaterial: byMaterial.map((r) => ({ ...r, kg: r.kg ?? "0", kes: r.kes ?? "0" })),
    byBuyer: byBuyer.map((r) => ({ ...r, kes: r.kes ?? "0" })),
  }
}

export const EXPORT_MAX_ROWS = 50_000
export async function loadSalesForExport(user: CurrentUser, p: SaleListParams) {
  return baseSelect()
    .where(saleWhere(user, { ...p, deleted: false }))
    .orderBy(...order)
    .limit(EXPORT_MAX_ROWS)
}

/** One row per material line (SAL-02); lines of deleted sales never appear. */
export async function loadSaleLinesForExport(user: CurrentUser, p: SaleListParams) {
  return db
    .select({
      saleDate: sale.saleDate,
      siteName: site.name,
      buyerName: buyer.name,
      referenceNo: sale.referenceNo,
      paymentStatus: sale.paymentStatus,
      materialCode: materialCategory.code,
      materialName: materialCategory.name,
      weightKg: saleLine.weightKg,
      priceKesPerKg: saleLine.priceKesPerKg,
      lineTotalKes: saleLine.lineTotalKes,
    })
    .from(saleLine)
    .innerJoin(sale, eq(sale.id, saleLine.saleId))
    .innerJoin(site, eq(site.id, sale.siteId))
    .innerJoin(buyer, eq(buyer.id, sale.buyerId))
    .innerJoin(materialCategory, eq(materialCategory.id, saleLine.materialId))
    .where(and(saleWhere(user, { ...p, deleted: false }), p.materialId ? eq(saleLine.materialId, p.materialId) : undefined))
    .orderBy(...order, asc(materialCategory.sortOrder))
    .limit(EXPORT_MAX_ROWS)
}
export type SaleLineExportRow = Awaited<ReturnType<typeof loadSaleLinesForExport>>[number]

export async function loadSale(user: CurrentUser, id: string) {
  const [row] = await baseSelect()
    .where(and(eq(sale.id, id), recordScope(user, sale, { includeDeleted: user.role === "sys_admin" })))
    .limit(1)
  if (!row) return null
  const lines = await db
    .select({
      materialId: saleLine.materialId,
      materialName: materialCategory.name,
      weightKg: saleLine.weightKg,
      priceKesPerKg: saleLine.priceKesPerKg,
      lineTotalKes: saleLine.lineTotalKes,
    })
    .from(saleLine)
    .innerJoin(materialCategory, eq(materialCategory.id, saleLine.materialId))
    .where(eq(saleLine.saleId, id))
    .orderBy(asc(materialCategory.sortOrder))
  return { ...row, lines }
}

/** Buyers for the form (active, plus the current one) and for filters (all). */
export async function loadBuyerOptions(keepId: string | null = null) {
  const rows = await db.select({ id: buyer.id, name: buyer.name, active: buyer.active }).from(buyer).orderBy(asc(buyer.name))
  return {
    form: rows.filter((r) => r.active || r.id === keepId).map((r) => ({ value: r.id, label: r.name })),
    all: rows.map((r) => ({ value: r.id, label: r.name })),
  }
}
