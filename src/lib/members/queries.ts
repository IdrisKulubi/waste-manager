import "server-only"

import { and, asc, count, desc, eq, ilike, inArray, or, sql, sum, type SQL } from "drizzle-orm"
import db from "@/db/drizzle"
import { materialCategory, member, memberDelivery, memberMaterial, memberPayment, site, subCounty } from "@/db/schema"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted } from "@/lib/records/query"
import type { MemberListParams } from "./definitions"

/**
 * Member register reads. Personal data: every caller must have checked
 * canSeeMemberData() (requireRole(...MEMBER_DATA_ROLES)) first, except
 * loadMemberPicker(), which returns name + member number only.
 */

export function memberWhere(p: MemberListParams): SQL | undefined {
  const q = p.q.replace(/[%_\\]/g, "")
  return and(
    q
      ? or(
          ilike(member.fullName, `%${q}%`),
          ilike(member.memberNo, `%${q}%`),
          ilike(member.nationalId, `%${q.replace(/\s+/g, "")}%`),
          ilike(member.phone, `%${q.replace(/^0/, "").replace(/\s+/g, "")}%`)
        )
      : undefined,
    p.status ? eq(member.status, p.status) : undefined,
    p.siteId ? eq(member.mainSiteId, p.siteId) : undefined,
    p.subCountyId ? eq(member.subCountyId, p.subCountyId) : undefined,
    p.consent ? eq(member.consentGiven, p.consent === "yes") : undefined
  )
}

const materialCodes = sql<string>`coalesce((select string_agg(${materialCategory.code}, ', ' order by ${materialCategory.sortOrder}) from ${memberMaterial} join ${materialCategory} on ${materialCategory.id} = ${memberMaterial.materialId} where ${memberMaterial.memberId} = ${member.id}), '')`

const columns = {
  id: member.id,
  memberNo: member.memberNo,
  fullName: member.fullName,
  nationalId: member.nationalId,
  phone: member.phone,
  sex: member.sex,
  ageBand: member.ageBand,
  disability: member.disability,
  subCountyId: member.subCountyId,
  subCountyName: subCounty.name,
  mainSiteId: member.mainSiteId,
  mainSiteName: site.name,
  dateJoined: member.dateJoined,
  status: member.status,
  consentGiven: member.consentGiven,
  consentDate: member.consentDate,
  notes: member.notes,
  materialCodes,
  createdAt: member.createdAt,
}

function baseSelect() {
  return db.select(columns).from(member).innerJoin(site, eq(site.id, member.mainSiteId)).innerJoin(subCounty, eq(subCounty.id, member.subCountyId))
}

export type MemberListRow = Awaited<ReturnType<typeof loadMembersForExport>>[number]
const order = [asc(member.memberNo)]

export async function loadMemberPage(p: MemberListParams) {
  const where = memberWhere(p)
  const [rows, [matched], [all]] = await Promise.all([
    baseSelect().where(where).orderBy(...order).limit(PAGE_SIZE).offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(member).where(where),
    db
      .select({
        total: count(),
        active: sql<number>`count(*) filter (where ${member.status} = 'active')::int`,
        noConsent: sql<number>`count(*) filter (where ${member.status} = 'active' and not ${member.consentGiven})::int`,
        women: sql<number>`count(*) filter (where ${member.status} = 'active' and ${member.sex} = 'female')::int`,
      })
      .from(member),
  ])
  return { rows, matched: matched?.n ?? 0, totals: all ?? { total: 0, active: 0, noConsent: 0, women: 0 } }
}

export const EXPORT_MAX_ROWS = 50_000
export async function loadMembersForExport(p: MemberListParams) {
  return baseSelect().where(memberWhere(p)).orderBy(...order).limit(EXPORT_MAX_ROWS)
}

/** One member with materials and a summary of deliveries and payments (MEM-05). */
export async function loadMember(id: string) {
  const [row] = await baseSelect().where(eq(member.id, id)).limit(1)
  if (!row) return null
  const [materials, [delivered], [paid], deliveries, payments] = await Promise.all([
    db
      .select({ id: materialCategory.id, name: materialCategory.name, code: materialCategory.code })
      .from(memberMaterial)
      .innerJoin(materialCategory, eq(materialCategory.id, memberMaterial.materialId))
      .where(eq(memberMaterial.memberId, id))
      .orderBy(asc(materialCategory.sortOrder)),
    db
      .select({ n: count(), kg: sum(memberDelivery.weightKg), value: sum(memberDelivery.valueKes) })
      .from(memberDelivery)
      .where(and(eq(memberDelivery.memberId, id), notDeleted(memberDelivery))),
    db
      .select({ n: count(), kes: sum(memberPayment.amountKes) })
      .from(memberPayment)
      .where(and(eq(memberPayment.memberId, id), notDeleted(memberPayment))),
    db
      .select({ id: memberDelivery.id, date: memberDelivery.deliveryDate, material: materialCategory.name, kg: memberDelivery.weightKg, value: memberDelivery.valueKes })
      .from(memberDelivery)
      .innerJoin(materialCategory, eq(materialCategory.id, memberDelivery.materialId))
      .where(and(eq(memberDelivery.memberId, id), notDeleted(memberDelivery)))
      .orderBy(desc(memberDelivery.deliveryDate), desc(memberDelivery.createdAt))
      .limit(10),
    db
      .select({ id: memberPayment.id, date: memberPayment.paymentDate, amount: memberPayment.amountKes, method: memberPayment.method })
      .from(memberPayment)
      .where(and(eq(memberPayment.memberId, id), notDeleted(memberPayment)))
      .orderBy(desc(memberPayment.paymentDate), desc(memberPayment.createdAt))
      .limit(10),
  ])
  return {
    ...row,
    materials,
    summary: {
      deliveries: delivered?.n ?? 0,
      kg: delivered?.kg ?? "0",
      valueKes: delivered?.value ?? "0",
      payments: paid?.n ?? 0,
      paidKes: paid?.kes ?? "0",
    },
    deliveries,
    payments,
  }
}

export interface MemberOption {
  value: string
  label: string
}

/**
 * Members for pickers: name + member number only (§3.1: clerks and supervisors may see
 * these). `form` holds members who can receive a delivery (active, consent recorded)
 * plus `keepId`; `all` is for filters.
 */
export async function loadMemberPicker(keepId: string | null = null) {
  const rows = await db
    .select({ id: member.id, no: member.memberNo, name: member.fullName, status: member.status, consent: member.consentGiven })
    .from(member)
    .orderBy(asc(member.fullName))
  const label = (r: (typeof rows)[number]) => `${r.name} (${r.no})`
  return {
    form: rows.filter((r) => (r.status === "active" && r.consent) || r.id === keepId).map((r) => ({ value: r.id, label: label(r) })),
    all: rows.map((r) => ({ value: r.id, label: label(r) })),
  }
}

/** Reference lists for the member form and import. */
export async function loadMemberRefs(keep: { subCountyId?: string; siteId?: string; materialIds?: string[] } = {}) {
  const [subCounties, sites, materials] = await Promise.all([
    db.select({ id: subCounty.id, name: subCounty.name, active: subCounty.active }).from(subCounty).orderBy(asc(subCounty.name)),
    db.select({ id: site.id, name: site.name, active: site.active }).from(site).orderBy(asc(site.name)),
    db
      .select({ id: materialCategory.id, name: materialCategory.name, code: materialCategory.code, active: materialCategory.active })
      .from(materialCategory)
      .orderBy(asc(materialCategory.sortOrder)),
  ])
  return {
    subCounties: subCounties.filter((r) => r.active || r.id === keep.subCountyId).map((r) => ({ value: r.id, label: r.name })),
    sites: sites.filter((r) => r.active || r.id === keep.siteId).map((r) => ({ value: r.id, label: r.name })),
    materials: materials.filter((r) => r.active || keep.materialIds?.includes(r.id)).map((r) => ({ value: r.id, label: r.name, code: r.code })),
  }
}

/** National IDs already in the register (for import duplicate checks). */
export async function loadExistingNationalIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const rows = await db.select({ id: member.nationalId }).from(member).where(inArray(member.nationalId, ids))
  return new Set(rows.map((r) => r.id!))
}
