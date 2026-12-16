import "server-only"

import { and, asc, count, countDistinct, desc, eq, gte, lte, sql, sum, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import db from "@/db/drizzle"
import { appUser, intakeLoad, materialCategory, member, memberDelivery, site } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import type { CurrentUser } from "@/lib/auth/session"
import { canSeeMemberNames } from "@/lib/members/definitions"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted, recordScope } from "@/lib/records/query"
import type { DeliveryListParams } from "./definitions"

/**
 * Member delivery reads. Every query goes through deliveryWhere() (site scope +
 * not deleted). Rows carry member name/number; pages and exports drop them for
 * roles that see aggregates only (canSeeMemberNames, §12.3).
 */
export function deliveryWhere(user: CurrentUser, p: DeliveryListParams): SQL | undefined {
  const includeDeleted = p.deleted && user.role === "sys_admin"
  return and(
    recordScope(user, memberDelivery, { includeDeleted }),
    p.from ? gte(memberDelivery.deliveryDate, p.from) : undefined,
    p.to ? lte(memberDelivery.deliveryDate, p.to) : undefined,
    p.siteId && !isSiteBound(user.role) ? eq(memberDelivery.siteId, p.siteId) : undefined,
    p.memberId && canSeeMemberNames(user.role) ? eq(memberDelivery.memberId, p.memberId) : undefined,
    p.materialId ? eq(memberDelivery.materialId, p.materialId) : undefined
  )
}

const creator = alias(appUser, "creator")

const columns = {
  id: memberDelivery.id,
  deliveryDate: memberDelivery.deliveryDate,
  siteId: memberDelivery.siteId,
  siteName: site.name,
  memberId: memberDelivery.memberId,
  memberNo: member.memberNo,
  memberName: member.fullName,
  materialId: memberDelivery.materialId,
  materialName: materialCategory.name,
  materialCode: materialCategory.code,
  weightKg: memberDelivery.weightKg,
  weightMethod: memberDelivery.weightMethod,
  rateKesPerKg: memberDelivery.rateKesPerKg,
  valueKes: memberDelivery.valueKes,
  intakeLoadId: memberDelivery.intakeLoadId,
  intakeDate: intakeLoad.intakeDate,
  intakeRoute: intakeLoad.route,
  notes: memberDelivery.notes,
  isDeleted: memberDelivery.isDeleted,
  deletedReason: memberDelivery.deletedReason,
  deletedAt: memberDelivery.deletedAt,
  createdById: memberDelivery.createdById,
  createdAt: memberDelivery.createdAt,
  createdByName: creator.fullName,
}

/** Joins for delivery rows. No where: every caller adds deliveryWhere() (site scope + not deleted). */
function baseSelect() {
  return db
    .select(columns)
    .from(memberDelivery)
    .innerJoin(site, eq(site.id, memberDelivery.siteId))
    .innerJoin(member, eq(member.id, memberDelivery.memberId))
    .innerJoin(materialCategory, eq(materialCategory.id, memberDelivery.materialId))
    .leftJoin(intakeLoad, eq(intakeLoad.id, memberDelivery.intakeLoadId))
    .innerJoin(creator, eq(creator.id, memberDelivery.createdById))
}

export type DeliveryListRow = Awaited<ReturnType<typeof loadDeliveriesForExport>>[number]
const order = [desc(memberDelivery.deliveryDate), desc(memberDelivery.createdAt), asc(materialCategory.sortOrder)]

export async function loadDeliveryPage(user: CurrentUser, p: DeliveryListParams) {
  const where = deliveryWhere(user, p)
  const totalsWhere = and(where, notDeleted(memberDelivery))
  const [rows, [matched], [totals], byMaterial, byMember] = await Promise.all([
    baseSelect().where(where).orderBy(...order).limit(PAGE_SIZE).offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(memberDelivery).where(where),
    db
      .select({
        deliveries: count(),
        members: countDistinct(memberDelivery.memberId),
        kg: sum(memberDelivery.weightKg),
        estimatedKg: sql<string>`coalesce(sum(${memberDelivery.weightKg}) filter (where ${memberDelivery.weightMethod} = 'estimated'), 0)`,
        valueKes: sum(memberDelivery.valueKes),
      })
      .from(memberDelivery)
      .where(totalsWhere),
    db
      .select({ id: materialCategory.id, label: materialCategory.name, count: count(), kg: sum(memberDelivery.weightKg), kes: sum(memberDelivery.valueKes) })
      .from(memberDelivery)
      .innerJoin(materialCategory, eq(materialCategory.id, memberDelivery.materialId))
      .where(totalsWhere)
      .groupBy(materialCategory.id, materialCategory.name, materialCategory.sortOrder)
      .orderBy(asc(materialCategory.sortOrder)),
    canSeeMemberNames(user.role)
      ? db
          .select({ id: member.id, label: sql<string>`${member.fullName} || ' (' || ${member.memberNo} || ')'`, count: count(), kg: sum(memberDelivery.weightKg), kes: sum(memberDelivery.valueKes) })
          .from(memberDelivery)
          .innerJoin(member, eq(member.id, memberDelivery.memberId))
          .where(totalsWhere)
          .groupBy(member.id, member.fullName, member.memberNo)
          .orderBy(desc(sum(memberDelivery.weightKg)))
          .limit(20)
      : Promise.resolve([]),
  ])
  return {
    rows,
    matched: matched?.n ?? 0,
    totals: {
      deliveries: totals?.deliveries ?? 0,
      members: totals?.members ?? 0,
      kg: totals?.kg ?? "0",
      estimatedKg: totals?.estimatedKg ?? "0",
      valueKes: totals?.valueKes ?? "0",
    },
    byMaterial: byMaterial.map((r) => ({ ...r, kg: r.kg ?? "0", kes: r.kes ?? "0" })),
    byMember: byMember.map((r) => ({ ...r, kg: r.kg ?? "0", kes: r.kes ?? "0" })),
  }
}

export const EXPORT_MAX_ROWS = 50_000
export async function loadDeliveriesForExport(user: CurrentUser, p: DeliveryListParams) {
  return baseSelect()
    .where(deliveryWhere(user, { ...p, deleted: false }))
    .orderBy(...order)
    .limit(EXPORT_MAX_ROWS)
}

export async function loadDelivery(user: CurrentUser, id: string) {
  const [row] = await baseSelect()
    .where(and(eq(memberDelivery.id, id), recordScope(user, memberDelivery, { includeDeleted: user.role === "sys_admin" })))
    .limit(1)
  return row ?? null
}
