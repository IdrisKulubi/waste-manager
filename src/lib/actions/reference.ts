"use server"

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { appUser, buyer, buyerMaterial, materialCategory, site, subCounty, vehicle, ward } from "@/db/schema"
import { audit } from "@/lib/audit"
import { requireRole } from "@/lib/auth/session"
import {
  isReferenceSlug,
  REFERENCE_DEFINITIONS,
  REFERENCE_SCHEMAS,
  referenceFormValues,
  type ReferenceFormState,
  type ReferenceSlug,
} from "@/lib/reference/definitions"
import { fieldErrorsOf } from "@/lib/users/validation"

/**
 * Add, edit, deactivate and reactivate reference items (ADM-06). System administrator
 * only; every write runs in one transaction with its audit entry (ADM-07). Nothing is
 * hard-deleted: rows in use are protected by RESTRICT foreign keys.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Row = Record<string, unknown> & { id: string }

const TABLES = {
  "sub-counties": subCounty,
  wards: ward,
  sites: site,
  materials: materialCategory,
  vehicles: vehicle,
  buyers: buyer,
} as const

/** Unique index → the field to blame, with a plain message. */
const DUPLICATE_MESSAGES: Record<string, [field: string, message: string]> = {
  sub_county_name_uq: ["name", "A sub-county with this name already exists."],
  ward_name_uq: ["name", "This sub-county already has a ward with this name."],
  site_name_uq: ["name", "A site with this name already exists."],
  material_category_code_uq: ["code", "Another material already uses this code."],
  vehicle_registration_uq: ["registration", "This vehicle is already in the list."],
  buyer_name_uq: ["name", "A buyer with this name already exists."],
}

/** Postgres error details, whether or not Drizzle wrapped the driver error. */
function pgError(err: unknown): { code?: string; constraint?: string } {
  const e = err as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } }
  return e?.code ? e : (e?.cause ?? {})
}

async function readRow(tx: Tx | typeof db, slug: ReferenceSlug, id: string): Promise<Row | null> {
  const table = TABLES[slug]
  const [row] = await tx.select().from(table).where(eq(table.id, id)).limit(1)
  if (!row) return null
  if (slug !== "buyers") return row as Row
  const mats = await tx
    .select({ code: materialCategory.code })
    .from(buyerMaterial)
    .innerJoin(materialCategory, eq(materialCategory.id, buyerMaterial.materialId))
    .where(eq(buyerMaterial.buyerId, id))
  return { ...(row as Row), materials: mats.map((m) => m.code).sort() }
}

/** Audit snapshot: drop bookkeeping columns that only add noise. */
function snapshot(row: Row | null): Record<string, unknown> | null {
  if (!row) return null
  const rest: Record<string, unknown> = { ...row }
  delete rest.createdAt
  delete rest.updatedAt
  delete rest.createdById
  delete rest.updatedById
  return rest
}

/** Insert or update one item. Returns the saved id. */
async function write(
  tx: Tx,
  slug: ReferenceSlug,
  id: string | null,
  data: Record<string, unknown>,
  adminId: string
): Promise<string> {
  const now = new Date()
  const { materialIds, ...fields } = data as Record<string, unknown> & { materialIds?: string[] }
  const table = TABLES[slug]

  let savedId: string
  if (id) {
    const [row] = await tx
      .update(table)
      .set({ ...fields, updatedAt: now, updatedById: adminId })
      .where(eq(table.id, id))
      .returning({ id: table.id })
    savedId = row.id
  } else {
    const [row] = await tx
      .insert(table)
      .values({ ...fields, createdById: adminId, updatedById: adminId } as typeof table.$inferInsert)
      .returning({ id: table.id })
    savedId = row.id
  }

  if (slug === "buyers") {
    await tx.delete(buyerMaterial).where(eq(buyerMaterial.buyerId, savedId))
    if (materialIds?.length) {
      await tx.insert(buyerMaterial).values(materialIds.map((materialId) => ({ buyerId: savedId, materialId })))
    }
  }
  return savedId
}

/** Rules that need the database (beyond the Zod schema). */
async function crossChecks(slug: ReferenceSlug, data: Record<string, unknown>): Promise<Record<string, string> | null> {
  if (slug === "sites" && data.wardId) {
    const [w] = await db.select({ subCountyId: ward.subCountyId }).from(ward).where(eq(ward.id, String(data.wardId))).limit(1)
    if (!w) return { wardId: "Choose a ward from the list." }
    if (w.subCountyId !== data.subCountyId) return { wardId: "This ward is in a different sub-county." }
  }
  if (slug === "wards") {
    const [sc] = await db.select({ id: subCounty.id }).from(subCounty).where(eq(subCounty.id, String(data.subCountyId))).limit(1)
    if (!sc) return { subCountyId: "Choose the sub-county." }
  }
  return null
}

export async function saveReference(
  slug: ReferenceSlug,
  id: string | null,
  _prev: ReferenceFormState | null,
  formData: FormData
): Promise<ReferenceFormState> {
  const admin = await requireRole("sys_admin")
  if (!isReferenceSlug(slug)) return { ok: false, message: "Unknown list." }
  const def = REFERENCE_DEFINITIONS[slug]
  const values = referenceFormValues(def, formData)

  const parsed = REFERENCE_SCHEMAS[slug].safeParse(values)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error) as Record<string, string>, values }
  const data = parsed.data as Record<string, unknown>

  const problems = await crossChecks(slug, data)
  if (problems) return { ok: false, fieldErrors: problems, values }

  const before = id ? await readRow(db, slug, id) : null
  if (id && !before) return { ok: false, message: `This ${def.singular} no longer exists.`, values }

  try {
    await db.transaction(async (tx) => {
      const savedId = await write(tx, slug, id, data, admin.id)
      const after = await readRow(tx, slug, savedId)
      await audit(tx, {
        user: { id: admin.id, username: admin.username },
        action: id ? "update" : "create",
        model: def.model,
        recordId: savedId,
        before: snapshot(before),
        after: snapshot(after),
      })
    })
  } catch (err) {
    const { code, constraint } = pgError(err)
    if (code === "23505" && constraint && DUPLICATE_MESSAGES[constraint]) {
      const [field, message] = DUPLICATE_MESSAGES[constraint]
      return { ok: false, fieldErrors: { [field]: message }, values }
    }
    throw err
  }

  revalidatePath("/admin/reference", "layout")
  return { ok: true, message: id ? "Changes saved." : `${capitalize(def.singular)} added.` }
}

/** Deactivate (hidden from new entries, kept on old records) or reactivate. */
export async function setReferenceActive(slug: ReferenceSlug, id: string, active: boolean): Promise<ReferenceFormState> {
  const admin = await requireRole("sys_admin")
  if (!isReferenceSlug(slug)) return { ok: false, message: "Unknown list." }
  const def = REFERENCE_DEFINITIONS[slug]
  const table = TABLES[slug]

  const before = await readRow(db, slug, id)
  if (!before) return { ok: false, message: `This ${def.singular} no longer exists.` }
  if (before.active === active) return { ok: true, message: active ? "Already active." : "Already deactivated." }

  if (!active && slug === "sites") {
    const [user] = await db
      .select({ username: appUser.username })
      .from(appUser)
      .where(and(eq(appUser.siteId, id), eq(appUser.isActive, true)))
      .limit(1)
    if (user) return { ok: false, message: `Active users are linked to this site (e.g. ${user.username}). Move them to another site first.` }
  }

  await db.transaction(async (tx) => {
    await tx.update(table).set({ active, updatedAt: new Date(), updatedById: admin.id }).where(eq(table.id, id))
    await audit(tx, {
      user: { id: admin.id, username: admin.username },
      action: "update",
      model: def.model,
      recordId: id,
      before: { active: !active },
      after: { active },
    })
  })

  revalidatePath("/admin/reference", "layout")
  return { ok: true, message: active ? `${capitalize(def.singular)} reactivated.` : `${capitalize(def.singular)} deactivated. It stays on old records but can't be picked for new ones.` }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
