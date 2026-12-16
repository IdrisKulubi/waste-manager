"use server"

import { and, asc, eq, inArray, ne, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { intakeLoad, materialCategory, site, sortingBatch, sortingLine, type SortingBatchRow } from "@/db/schema"
import { audit, auditDiff } from "@/lib/audit"
import { addDecimal } from "@/lib/decimal"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole, type CurrentUser } from "@/lib/auth/session"
import { issuesToErrors, readLines } from "@/lib/records/lines"
import { isUnchanged, loadOwnRecord, restoreRecord, softDeleteRecord } from "@/lib/records/mutations"
import { notDeleted, recordScope } from "@/lib/records/query"
import { canEditRecord, oldDateWarning, reasonSchema, RECORDING_ROLES, type RecordFormState, type RecordWarning } from "@/lib/records/rules"
import { overIntakeWarning, SORTING_FIELDS, SORTING_LINE_FIELDS, sortingSchema, sortingSummary, type SortingInput } from "@/lib/sorting/definitions"
import { formValues } from "@/lib/users/validation"

/**
 * Sorting batches (SRT-01): the batch and its material lines are written in one
 * transaction with one audit entry that includes the lines.
 */

const MODEL = "sorting_batch"
const PATH = "/sorting"

async function linesOf(batchId: string) {
  // Only called for a parent already loaded through loadOwnRecord (recordScope), so its lines are in scope.
  return db
    .select({ materialId: sortingLine.materialId, weightKg: sortingLine.weightKg, weightMethod: sortingLine.weightMethod })
    .from(sortingLine)
    .where(eq(sortingLine.batchId, batchId))
    .orderBy(asc(sortingLine.materialId))
}

/** What other (not deleted) batches have already sorted from this intake, recovered + residual. */
async function sortedFromIntake(intakeLoadId: string, excludeBatchId: string | null): Promise<string> {
  const [row] = await db
    .select({
      kg: sql<string>`coalesce(sum(${sortingBatch.residualKg} + coalesce((select sum(${sortingLine.weightKg}) from ${sortingLine} where ${sortingLine.batchId} = ${sortingBatch.id}), 0)), 0)::numeric(14,2)::text`,
    })
    .from(sortingBatch)
    .where(and(notDeleted(sortingBatch), eq(sortingBatch.intakeLoadId, intakeLoadId), excludeBatchId ? ne(sortingBatch.id, excludeBatchId) : undefined))
  return row?.kg ?? "0"
}

async function crossCheck(user: CurrentUser, input: SortingInput, previous: SortingBatchRow | null, keepMaterials: string[]): Promise<{ errors: Record<string, string>; intakeKg: string | null }> {
  const errors: Record<string, string> = {}
  const ids = [...new Set(input.lines.map((l) => l.materialId))]
  const [[mrf], materials, intake] = await Promise.all([
    db.select({ type: site.type, active: site.active }).from(site).where(eq(site.id, input.siteId)),
    ids.length ? db.select({ id: materialCategory.id, active: materialCategory.active }).from(materialCategory).where(inArray(materialCategory.id, ids)) : Promise.resolve([]),
    input.intakeLoadId
      ? db.select({ siteId: intakeLoad.siteId, weightKg: intakeLoad.weightKg }).from(intakeLoad).where(and(eq(intakeLoad.id, input.intakeLoadId), recordScope(user, intakeLoad)))
      : Promise.resolve([]),
  ])
  if (!mrf || mrf.type !== "mrf") errors.siteId = "Sorting is recorded at an MRF. Choose an MRF."
  else if (!mrf.active && previous?.siteId !== input.siteId) errors.siteId = "This MRF is deactivated."
  input.lines.forEach((l, i) => {
    const m = materials.find((x) => x.id === l.materialId)
    if (!m || (!m.active && !keepMaterials.includes(l.materialId))) errors[`lines.${i}.materialId`] = "Choose an active material from the list."
  })
  if (input.intakeLoadId) {
    const [row] = intake
    if (!row) errors.intakeLoadId = "Choose an intake from the list."
    else if (row.siteId !== input.siteId) errors.intakeLoadId = "That intake was received at a different MRF."
  }
  return { errors, intakeKg: intake[0]?.weightKg ?? null }
}

export async function saveSorting(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user = await requireRole(...RECORDING_ROLES)
  const values = formValues(formData, SORTING_FIELDS)
  const lines = readLines(formData, SORTING_LINE_FIELDS)
  values.lines = JSON.stringify(lines)
  const confirmed = formData.get("confirm") === "1"

  if (isSiteBound(user.role)) {
    if (!user.siteId) return { ok: false, message: "Your account has no site yet. Ask the administrator to set it.", values }
    values.siteId = user.siteId
  }

  const previous = id ? ((await loadOwnRecord(user, MODEL, id)) as SortingBatchRow | null) : null
  if (id && !previous) return { ok: false, message: "This batch doesn't exist or isn't at your site.", values }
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

  const parsed = sortingSchema().safeParse({ ...values, lines })
  if (!parsed.success) return { ok: false, fieldErrors: issuesToErrors(parsed.error), values }
  const input = parsed.data

  const { errors, intakeKg } = await crossCheck(user, input, previous, previousLines.map((l) => l.materialId))
  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors, values }

  if (!confirmed) {
    const summary = sortingSummary(input.lines, input.residualKg)
    const overIntake =
      input.intakeLoadId && intakeKg
        ? overIntakeWarning(addDecimal(summary.recovered, summary.residual), await sortedFromIntake(input.intakeLoadId, previous?.id ?? null), intakeKg)
        : null
    const warnings = [overIntake, oldDateWarning(input.sortDate, user.role)].filter((w): w is RecordWarning => w !== null)
    if (warnings.length > 0) return { ok: false, warnings, values }
  }

  const data = {
    sortDate: input.sortDate,
    siteId: input.siteId,
    intakeLoadId: input.intakeLoadId,
    residualKg: input.residualKg,
    residualMethod: input.residualMethod,
    notes: input.notes,
  }
  const newLines = input.lines.map((l) => ({ materialId: l.materialId, weightKg: l.weightKg, weightMethod: l.weightMethod }))

  if (previous) {
    const key = (ls: Record<string, unknown>[]) =>
      JSON.stringify(ls.map((l) => ["materialId","weightKg","weightMethod"].map((k) => String(l[k]))).sort())
    if (isUnchanged(previous, data) && key(previousLines) === key(newLines)) {
      return { ok: true, message: "No changes to save.", id: previous.id }
    }
  }

  const savedId = await db.transaction(async (tx) => {
    if (!previous) {
      const [row] = await tx.insert(sortingBatch).values({ ...data, createdById: user.id }).returning()
      if (newLines.length) await tx.insert(sortingLine).values(newLines.map((l) => ({ ...l, batchId: row!.id })))
      await audit(tx, { user, action: "create", model: MODEL, recordId: row!.id, before: null, after: { ...row, lines: newLines } })
      return row!.id
    }
    const [after] = await tx
      .update(sortingBatch)
      .set({ ...data, updatedAt: new Date(), updatedById: user.id })
      .where(eq(sortingBatch.id, previous.id))
      .returning()
    // Lines are replaced as a set; the audit entry shows the old and new sets.
    await tx.delete(sortingLine).where(eq(sortingLine.batchId, previous.id))
    if (newLines.length) await tx.insert(sortingLine).values(newLines.map((l) => ({ ...l, batchId: previous.id })))
    const sortKey = (l: { materialId: string }) => l.materialId
    const diff = auditDiff(
      { ...previous, lines: [...previousLines].sort((a, b) => sortKey(a).localeCompare(sortKey(b))) },
      { ...after, lines: [...newLines].sort((a, b) => sortKey(a).localeCompare(sortKey(b))) }
    )
    await audit(tx, { user, action: "update", model: MODEL, recordId: previous.id, changes: reason ? { ...diff, reason } : diff })
    return previous.id
  })

  revalidatePath(PATH)
  return previous
    ? { ok: true, message: "Changes saved.", id: savedId }
    : { ok: true, message: "Sorting batch saved.", id: savedId, values: { sortDate: input.sortDate } }
}

export async function deleteSorting(id: string, reason: string): Promise<RecordFormState> {
  const r = await softDeleteRecord(await requireRole(...RECORDING_ROLES), MODEL, id, reason, "batch")
  if (r.ok) revalidatePath(PATH)
  return r
}

export async function restoreSorting(id: string): Promise<RecordFormState> {
  const r = await restoreRecord(await requireRole("sys_admin"), MODEL, id, "batch")
  if (r.ok) revalidatePath(PATH)
  return r
}
