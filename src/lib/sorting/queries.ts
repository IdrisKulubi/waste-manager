import "server-only"

import { and, asc, count, desc, eq, exists, gte, lte, or, sql, sum, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import db from "@/db/drizzle"
import { appUser, intakeLoad, materialCategory, site, sortingBatch, sortingLine } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import type { CurrentUser } from "@/lib/auth/session"
import { TRIP_PICK_DAYS } from "@/lib/intake/queries"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted, recordScope } from "@/lib/records/query"
import { addDays, todayNairobi } from "@/lib/time"
import type { SortingListParams } from "./definitions"

/** Sorting reads. Batch queries go through sortingWhere(); line queries join a scoped batch. */
export function sortingWhere(user: CurrentUser, p: SortingListParams): SQL | undefined {
  const includeDeleted = p.deleted && user.role === "sys_admin"
  return and(
    recordScope(user, sortingBatch, { includeDeleted }),
    p.from ? gte(sortingBatch.sortDate, p.from) : undefined,
    p.to ? lte(sortingBatch.sortDate, p.to) : undefined,
    p.siteId && !isSiteBound(user.role) ? eq(sortingBatch.siteId, p.siteId) : undefined,
    p.materialId
      ? exists(
          db
            .select({ one: sql`1` })
            .from(sortingLine)
            .where(and(eq(sortingLine.batchId, sortingBatch.id), eq(sortingLine.materialId, p.materialId)))
        )
      : undefined
  )
}

const creator = alias(appUser, "creator")

const recovered = sql<string>`coalesce((select sum(${sortingLine.weightKg}) from ${sortingLine} where ${sortingLine.batchId} = ${sortingBatch.id}), 0)`
const lineCount = sql<number>`(select count(*)::int from ${sortingLine} where ${sortingLine.batchId} = ${sortingBatch.id})`

const columns = {
  id: sortingBatch.id,
  sortDate: sortingBatch.sortDate,
  siteId: sortingBatch.siteId,
  siteName: site.name,
  intakeLoadId: sortingBatch.intakeLoadId,
  intakeDate: intakeLoad.intakeDate,
  intakeRoute: intakeLoad.route,
  intakeKg: intakeLoad.weightKg,
  residualKg: sortingBatch.residualKg,
  residualMethod: sortingBatch.residualMethod,
  recoveredKg: recovered,
  lineCount,
  notes: sortingBatch.notes,
  isDeleted: sortingBatch.isDeleted,
  deletedReason: sortingBatch.deletedReason,
  deletedAt: sortingBatch.deletedAt,
  createdById: sortingBatch.createdById,
  createdAt: sortingBatch.createdAt,
  createdByName: creator.fullName,
}

/** Joins for batch rows. No where: every caller adds sortingWhere() (site scope + not deleted). */
function baseSelect() {
  return db
    .select(columns)
    .from(sortingBatch)
    .innerJoin(site, eq(site.id, sortingBatch.siteId))
    .leftJoin(intakeLoad, eq(intakeLoad.id, sortingBatch.intakeLoadId))
    .innerJoin(creator, eq(creator.id, sortingBatch.createdById))
}

export type SortingBatchListRow = Awaited<ReturnType<typeof loadSortingForExport>>[number]
const order = [desc(sortingBatch.sortDate), desc(sortingBatch.createdAt)]

export async function loadSortingPage(user: CurrentUser, p: SortingListParams) {
  const where = sortingWhere(user, p)
  const totalsWhere = and(where, notDeleted(sortingBatch))
  const [rows, [matched], [batchTotals], [lineTotals], byMaterial] = await Promise.all([
    baseSelect().where(where).orderBy(...order).limit(PAGE_SIZE).offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(sortingBatch).where(where),
    db.select({ batches: count(), residualKg: sum(sortingBatch.residualKg) }).from(sortingBatch).where(totalsWhere),
    db
      .select({
        kg: sum(sortingLine.weightKg),
        estimatedKg: sql<string>`coalesce(sum(${sortingLine.weightKg}) filter (where ${sortingLine.weightMethod} = 'estimated'), 0)`,
      })
      .from(sortingLine)
      .innerJoin(sortingBatch, eq(sortingBatch.id, sortingLine.batchId))
      .where(totalsWhere),
    db
      .select({ id: materialCategory.id, label: materialCategory.name, code: materialCategory.code, count: count(), kg: sum(sortingLine.weightKg) })
      .from(sortingLine)
      .innerJoin(sortingBatch, eq(sortingBatch.id, sortingLine.batchId))
      .innerJoin(materialCategory, eq(materialCategory.id, sortingLine.materialId))
      .where(totalsWhere)
      .groupBy(materialCategory.id, materialCategory.name, materialCategory.code, materialCategory.sortOrder)
      .orderBy(asc(materialCategory.sortOrder)),
  ])
  return {
    rows,
    matched: matched?.n ?? 0,
    totals: {
      batches: batchTotals?.batches ?? 0,
      recoveredKg: lineTotals?.kg ?? "0",
      estimatedKg: lineTotals?.estimatedKg ?? "0",
      residualKg: batchTotals?.residualKg ?? "0",
    },
    byMaterial: byMaterial.map((r) => ({ ...r, kg: r.kg ?? "0" })),
  }
}

export const EXPORT_MAX_ROWS = 50_000
export async function loadSortingForExport(user: CurrentUser, p: SortingListParams) {
  return baseSelect()
    .where(sortingWhere(user, { ...p, deleted: false }))
    .orderBy(...order)
    .limit(EXPORT_MAX_ROWS)
}

/** One row per material line, for analysis (SRT-02); lines of deleted batches never appear. */
export async function loadSortingLinesForExport(user: CurrentUser, p: SortingListParams) {
  return db
    .select({
      sortDate: sortingBatch.sortDate,
      siteName: site.name,
      batchId: sortingBatch.id,
      materialCode: materialCategory.code,
      materialName: materialCategory.name,
      weightKg: sortingLine.weightKg,
      weightMethod: sortingLine.weightMethod,
    })
    .from(sortingLine)
    .innerJoin(sortingBatch, eq(sortingBatch.id, sortingLine.batchId))
    .innerJoin(site, eq(site.id, sortingBatch.siteId))
    .innerJoin(materialCategory, eq(materialCategory.id, sortingLine.materialId))
    .where(and(sortingWhere(user, { ...p, deleted: false }), p.materialId ? eq(sortingLine.materialId, p.materialId) : undefined))
    .orderBy(...order, asc(materialCategory.sortOrder))
    .limit(EXPORT_MAX_ROWS)
}
export type SortingLineExportRow = Awaited<ReturnType<typeof loadSortingLinesForExport>>[number]

/** A batch the user may see, with its lines. */
export async function loadSortingBatch(user: CurrentUser, id: string) {
  const [batch] = await baseSelect()
    .where(and(eq(sortingBatch.id, id), recordScope(user, sortingBatch, { includeDeleted: user.role === "sys_admin" })))
    .limit(1)
  if (!batch) return null
  const lines = await db
    .select({
      materialId: sortingLine.materialId,
      materialName: materialCategory.name,
      materialCode: materialCategory.code,
      weightKg: sortingLine.weightKg,
      weightMethod: sortingLine.weightMethod,
    })
    .from(sortingLine)
    .innerJoin(materialCategory, eq(materialCategory.id, sortingLine.materialId))
    .where(eq(sortingLine.batchId, id))
    .orderBy(asc(materialCategory.sortOrder))
  return { ...batch, lines }
}

export interface MaterialOption {
  value: string
  label: string
}

/** Active materials in their usual order; `keep` adds inactive ones already on a record. */
export async function loadMaterialOptions(keep: string[] = []): Promise<MaterialOption[]> {
  const rows = await db
    .select({ id: materialCategory.id, name: materialCategory.name, code: materialCategory.code, active: materialCategory.active })
    .from(materialCategory)
    .orderBy(asc(materialCategory.sortOrder))
  return rows.filter((r) => r.active || keep.includes(r.id)).map((r) => ({ value: r.id, label: `${r.name} (${r.code})` }))
}

/** Recent intakes the user can see, to link a batch to (optional). */
export async function loadIntakeOptions(user: CurrentUser, keepId: string | null = null) {
  const since = addDays(todayNairobi(), -TRIP_PICK_DAYS)
  const rows = await db
    .select({ id: intakeLoad.id, siteId: intakeLoad.siteId, date: intakeLoad.intakeDate, time: intakeLoad.intakeTime, route: intakeLoad.route, kg: intakeLoad.weightKg })
    .from(intakeLoad)
    .where(and(recordScope(user, intakeLoad), or(gte(intakeLoad.intakeDate, since), keepId ? eq(intakeLoad.id, keepId) : undefined)))
    .orderBy(desc(intakeLoad.intakeDate), desc(intakeLoad.intakeTime))
    .limit(200)
  return rows.map((r) => ({
    value: r.id,
    siteId: r.siteId,
    label: `${r.date.split("-").reverse().join("/")} ${r.time.slice(0, 5)} · route ${r.route} · ${Number(r.kg).toLocaleString("en-KE")} kg`,
  }))
}
