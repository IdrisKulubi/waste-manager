import "server-only"

import { asc, count, eq } from "drizzle-orm"
import db from "@/db/drizzle"
import { appUser, buyer, buyerMaterial, materialCategory, site, subCounty, vehicle, ward } from "@/db/schema"
import { formatKg } from "@/lib/format"
import {
  BUYER_TYPE_LABELS,
  formatRegistration,
  MATERIAL_GROUP_LABELS,
  SITE_TYPE_LABELS,
  VEHICLE_OWNER_LABELS,
  VEHICLE_TYPE_LABELS,
  type OptionSource,
  type ReferenceSlug,
} from "./definitions"

/** One row as the list screen shows it, plus the raw values its edit form starts from. */
export interface ReferenceListRow {
  id: string
  active: boolean
  /** Text per column key. */
  cells: Record<string, string>
  /** Form field values (strings), for the edit pop-up. */
  values: Record<string, string>
}

export interface PickOption {
  value: string
  label: string
  /** For wards: the sub-county id. */
  parent?: string
}

export type PickLists = Record<OptionSource, PickOption[]>

const off = (active: boolean) => (active ? "" : " (deactivated)")
const s = (v: string | null | undefined) => v ?? ""

/** Choices for selects: sub-counties, wards and materials (active first, deactivated marked). */
export async function loadPickLists(): Promise<PickLists> {
  const [scs, ws, ms] = await Promise.all([
    db.select({ id: subCounty.id, name: subCounty.name, active: subCounty.active }).from(subCounty).orderBy(asc(subCounty.name)),
    db.select({ id: ward.id, name: ward.name, active: ward.active, parent: ward.subCountyId }).from(ward).orderBy(asc(ward.name)),
    db
      .select({ id: materialCategory.id, code: materialCategory.code, name: materialCategory.name, active: materialCategory.active })
      .from(materialCategory)
      .orderBy(asc(materialCategory.sortOrder), asc(materialCategory.code)),
  ])
  return {
    subCounties: scs.map((r) => ({ value: r.id, label: r.name + off(r.active) })),
    wards: ws.map((r) => ({ value: r.id, label: r.name + off(r.active), parent: r.parent })),
    materials: ms.map((r) => ({ value: r.id, label: `${r.code} – ${r.name}${off(r.active)}` })),
  }
}

/** Sites for the user form's site picker (active only, plus `keepId` if it is deactivated). */
export async function loadSiteOptions(): Promise<PickOption[]> {
  const rows = await db
    .select({ id: site.id, name: site.name, type: site.type, active: site.active })
    .from(site)
    .orderBy(asc(site.name))
  return rows.map((r) => ({ value: r.id, label: `${r.name} · ${SITE_TYPE_LABELS[r.type]}${off(r.active)}` }))
}

export async function loadReferenceRows(slug: ReferenceSlug): Promise<ReferenceListRow[]> {
  switch (slug) {
    case "sub-counties": {
      const [rows, wardCounts, siteCounts] = await Promise.all([
        db.select().from(subCounty).orderBy(asc(subCounty.name)),
        db.select({ id: ward.subCountyId, n: count() }).from(ward).groupBy(ward.subCountyId),
        db.select({ id: site.subCountyId, n: count() }).from(site).groupBy(site.subCountyId),
      ])
      const n = (list: { id: string | null; n: number }[], id: string) => String(list.find((x) => x.id === id)?.n ?? 0)
      return rows.map((r) => ({
        id: r.id,
        active: r.active,
        cells: { name: r.name, wards: n(wardCounts, r.id), sites: n(siteCounts, r.id) },
        values: { name: r.name },
      }))
    }

    case "wards": {
      const rows = await db
        .select({ w: ward, sc: subCounty.name })
        .from(ward)
        .innerJoin(subCounty, eq(subCounty.id, ward.subCountyId))
        .orderBy(asc(subCounty.name), asc(ward.name))
      return rows.map(({ w, sc }) => ({
        id: w.id,
        active: w.active,
        cells: { name: w.name, subCounty: sc },
        values: { name: w.name, subCountyId: w.subCountyId },
      }))
    }

    case "sites": {
      const [rows, userCounts] = await Promise.all([
        db
          .select({ s: site, sc: subCounty.name, w: ward.name })
          .from(site)
          .leftJoin(subCounty, eq(subCounty.id, site.subCountyId))
          .leftJoin(ward, eq(ward.id, site.wardId))
          .orderBy(asc(site.name)),
        db.select({ id: appUser.siteId, n: count() }).from(appUser).groupBy(appUser.siteId),
      ])
      return rows.map(({ s: r, sc, w }) => ({
        id: r.id,
        active: r.active,
        cells: {
          name: r.name,
          type: SITE_TYPE_LABELS[r.type],
          place: [sc, w].filter(Boolean).join(" / ") || "Not set",
          users: String(userCounts.find((x) => x.id === r.id)?.n ?? 0),
        },
        values: {
          name: r.name,
          type: r.type,
          subCountyId: s(r.subCountyId),
          wardId: s(r.wardId),
          gpsLat: s(r.gpsLat),
          gpsLng: s(r.gpsLng),
        },
      }))
    }

    case "materials": {
      const rows = await db.select().from(materialCategory).orderBy(asc(materialCategory.sortOrder), asc(materialCategory.code))
      return rows.map((r) => ({
        id: r.id,
        active: r.active,
        cells: {
          code: r.code,
          name: r.nameSw ? `${r.name} · ${r.nameSw}` : r.name,
          group: MATERIAL_GROUP_LABELS[r.group],
          flags: [r.isRecyclable ? "Recyclable" : "Not recyclable", r.isOrganic ? "organic" : ""].filter(Boolean).join(", "),
        },
        values: {
          code: r.code,
          name: r.name,
          nameSw: s(r.nameSw),
          group: r.group,
          sortOrder: String(r.sortOrder),
          isRecyclable: r.isRecyclable ? "on" : "",
          isOrganic: r.isOrganic ? "on" : "",
        },
      }))
    }

    case "vehicles": {
      const rows = await db.select().from(vehicle).orderBy(asc(vehicle.registration))
      return rows.map((r) => ({
        id: r.id,
        active: r.active,
        cells: {
          registration: formatRegistration(r.registration),
          type: VEHICLE_TYPE_LABELS[r.type],
          owner: VEHICLE_OWNER_LABELS[r.owner],
          capacity: formatKg(r.capacityKg),
        },
        values: { registration: formatRegistration(r.registration), type: r.type, owner: r.owner, capacityKg: s(r.capacityKg) },
      }))
    }

    case "buyers": {
      const [rows, links] = await Promise.all([
        db.select().from(buyer).orderBy(asc(buyer.name)),
        db
          .select({ buyerId: buyerMaterial.buyerId, materialId: materialCategory.id, code: materialCategory.code })
          .from(buyerMaterial)
          .innerJoin(materialCategory, eq(materialCategory.id, buyerMaterial.materialId))
          .orderBy(asc(materialCategory.sortOrder)),
      ])
      return rows.map((r) => {
        const mine = links.filter((l) => l.buyerId === r.id)
        return {
          id: r.id,
          active: r.active,
          cells: {
            name: r.name,
            type: BUYER_TYPE_LABELS[r.type],
            contact: [r.contactPerson, r.phone].filter(Boolean).join(" · ") || "—",
            materials: mine.map((m) => m.code).join(", ") || "—",
          },
          values: {
            name: r.name,
            type: r.type,
            contactPerson: s(r.contactPerson),
            phone: s(r.phone),
            kraPin: s(r.kraPin),
            materialIds: mine.map((m) => m.materialId).join(","),
          },
        }
      })
    }
  }
}

/** Item counts for the overview page. */
export async function loadReferenceCounts(): Promise<Record<ReferenceSlug, { total: number; active: number }>> {
  const tables = { "sub-counties": subCounty, wards: ward, sites: site, materials: materialCategory, vehicles: vehicle, buyers: buyer } as const
  const entries = await Promise.all(
    (Object.keys(tables) as ReferenceSlug[]).map(async (slug) => {
      const t = tables[slug]
      const rows = await db.select({ active: t.active, n: count() }).from(t).groupBy(t.active)
      const total = rows.reduce((a, r) => a + r.n, 0)
      const active = rows.find((r) => r.active)?.n ?? 0
      return [slug, { total, active }] as const
    })
  )
  return Object.fromEntries(entries) as Record<ReferenceSlug, { total: number; active: number }>
}
