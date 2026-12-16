"use server"

import { and, asc, eq, inArray, ne, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { buyer, materialCategory, sale, saleLine, site, type SaleRow } from "@/db/schema"
import { audit, auditDiff } from "@/lib/audit"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole, type CurrentUser } from "@/lib/auth/session"
import { issuesToErrors, readLines } from "@/lib/records/lines"
import { isUnchanged, loadOwnRecord, restoreRecord, softDeleteRecord } from "@/lib/records/mutations"
import { notDeleted } from "@/lib/records/query"
import { canEditRecord, oldDateWarning, reasonSchema, RECORDING_ROLES, type RecordFormState, type RecordWarning } from "@/lib/records/rules"
import {
  computeSaleTotals,
  duplicateSaleWarning,
  highPriceWarning,
  normaliseReference,
  SALE_FIELDS,
  SALE_LINE_FIELDS,
  saleSchema,
  type SaleInput,
} from "@/lib/sales/definitions"
import { formValues } from "@/lib/users/validation"

/**
 * Sales (SAL-01): the sale and its lines are written in one transaction. Line totals
 * and the sale total are computed here from kg × price; the browser's numbers are ignored.
 */

const MODEL = "sale"
const PATH = "/sales"

async function linesOf(saleId: string) {
  // Only called for a parent already loaded through loadOwnRecord (recordScope), so its lines are in scope.
  return db
    .select({ materialId: saleLine.materialId, weightKg: saleLine.weightKg, priceKesPerKg: saleLine.priceKesPerKg, lineTotalKes: saleLine.lineTotalKes })
    .from(saleLine)
    .where(eq(saleLine.saleId, saleId))
    .orderBy(asc(saleLine.materialId))
}

async function crossCheck(input: SaleInput, previous: SaleRow | null, keepMaterials: string[]) {
  const errors: Record<string, string> = {}
  const ids = [...new Set(input.lines.map((l) => l.materialId))]
  const [[own], [b], materials] = await Promise.all([
    db.select({ active: site.active }).from(site).where(eq(site.id, input.siteId)),
    db.select({ active: buyer.active }).from(buyer).where(eq(buyer.id, input.buyerId)),
    db.select({ id: materialCategory.id, name: materialCategory.name, active: materialCategory.active }).from(materialCategory).where(inArray(materialCategory.id, ids)),
  ])
  if (!own || (!own.active && previous?.siteId !== input.siteId)) errors.siteId = "Choose an active site from the list."
  if (!b || (!b.active && previous?.buyerId !== input.buyerId)) errors.buyerId = "Choose an active buyer from the list."
  input.lines.forEach((l, i) => {
    const m = materials.find((x) => x.id === l.materialId)
    if (!m || (!m.active && !keepMaterials.includes(l.materialId))) errors[`lines.${i}.materialId`] = "Choose an active material from the list."
  })
  return { errors, materialName: (i: number) => materials.find((m) => m.id === input.lines[i]!.materialId)?.name ?? "A material" }
}

async function duplicates(input: SaleInput, id: string | null) {
  const ref = normaliseReference(input.referenceNo)
  if (!ref) return []
  return db
    .select({ saleDate: sale.saleDate })
    .from(sale)
    .where(
      and(
        notDeleted(sale),
        eq(sale.buyerId, input.buyerId),
        sql`upper(regexp_replace(${sale.referenceNo}, '\s', '', 'g')) = ${ref}`,
        id ? ne(sale.id, id) : undefined
      )
    )
}

export async function saveSale(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user: CurrentUser = await requireRole(...RECORDING_ROLES)
  const values = formValues(formData, SALE_FIELDS)
  const lines = readLines(formData, SALE_LINE_FIELDS)
  values.lines = JSON.stringify(lines)
  const confirmed = formData.get("confirm") === "1"

  if (isSiteBound(user.role)) {
    if (!user.siteId) return { ok: false, message: "Your account has no site yet. Ask the administrator to set it.", values }
    values.siteId = user.siteId
  }

  const previous = id ? ((await loadOwnRecord(user, MODEL, id)) as SaleRow | null) : null
  if (id && !previous) return { ok: false, message: "This sale doesn't exist or isn't at your site.", values }
  const previousLines = previous ? await linesOf(previous.id) : []

  let reason: string | null = null
  if (previous) {
    const decision = canEditRecord(user, previous)
    if (!decision.allowed) return { ok: false, message: decision.reason, values }
    if (decision.needsReason) {
      const r = reasonSchema.safeParse(values.reason)
      if (!r.success) return { ok: false, fieldErrors: { reason: r.error.issues[0]!.message }, values }
      reason = r.data
    }
  }

  const parsed = saleSchema().safeParse({ ...values, lines })
  if (!parsed.success) return { ok: false, fieldErrors: issuesToErrors(parsed.error), values }
  const input = parsed.data

  const { errors, materialName } = await crossCheck(input, previous, previousLines.map((l) => l.materialId))
  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors, values }

  if (!confirmed) {
    const warnings = [
      duplicateSaleWarning(await duplicates(input, id)),
      highPriceWarning(input.lines, materialName),
      oldDateWarning(input.saleDate, user.role),
    ].filter((w): w is RecordWarning => w !== null)
    if (warnings.length > 0) return { ok: false, warnings, values }
  }

  const totals = computeSaleTotals(input.lines)
  const data = {
    saleDate: input.saleDate,
    siteId: input.siteId,
    buyerId: input.buyerId,
    referenceNo: input.referenceNo,
    paymentStatus: input.paymentStatus,
    paymentMethod: input.paymentMethod,
    totalKes: totals.totalKes,
    notes: input.notes,
  }
  const newLines = totals.lines.map((l) => ({ materialId: l.materialId, weightKg: l.weightKg, priceKesPerKg: l.priceKesPerKg, lineTotalKes: l.lineTotalKes }))

  if (previous) {
    const key = (ls: Record<string, unknown>[]) =>
      JSON.stringify(ls.map((l) => ["materialId","weightKg","priceKesPerKg"].map((k) => String(l[k]))).sort())
    if (isUnchanged(previous, data) && key(previousLines) === key(newLines)) {
      return { ok: true, message: "No changes to save.", id: previous.id }
    }
  }

  const savedId = await db.transaction(async (tx) => {
    if (!previous) {
      const [row] = await tx.insert(sale).values({ ...data, createdById: user.id }).returning()
      await tx.insert(saleLine).values(newLines.map((l) => ({ ...l, saleId: row!.id })))
      await audit(tx, { user, action: "create", model: MODEL, recordId: row!.id, before: null, after: { ...row, lines: newLines } })
      return row!.id
    }
    const [after] = await tx
      .update(sale)
      .set({ ...data, updatedAt: new Date(), updatedById: user.id })
      .where(eq(sale.id, previous.id))
      .returning()
    await tx.delete(saleLine).where(eq(saleLine.saleId, previous.id))
    await tx.insert(saleLine).values(newLines.map((l) => ({ ...l, saleId: previous.id })))
    const byMaterial = (a: { materialId: string }, b: { materialId: string }) => a.materialId.localeCompare(b.materialId)
    const diff = auditDiff({ ...previous, lines: [...previousLines].sort(byMaterial) }, { ...after, lines: [...newLines].sort(byMaterial) })
    await audit(tx, { user, action: "update", model: MODEL, recordId: previous.id, changes: reason ? { ...diff, reason } : diff })
    return previous.id
  })

  revalidatePath(PATH)
  return previous
    ? { ok: true, message: "Changes saved.", id: savedId }
    : { ok: true, message: "Sale saved.", id: savedId, values: { saleDate: input.saleDate } }
}

export async function deleteSale(id: string, reason: string): Promise<RecordFormState> {
  const r = await softDeleteRecord(await requireRole(...RECORDING_ROLES), MODEL, id, reason, "sale")
  if (r.ok) revalidatePath(PATH)
  return r
}

export async function restoreSale(id: string): Promise<RecordFormState> {
  const r = await restoreRecord(await requireRole("sys_admin"), MODEL, id, "sale")
  if (r.ok) revalidatePath(PATH)
  return r
}
