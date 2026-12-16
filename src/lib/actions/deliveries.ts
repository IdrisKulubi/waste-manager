"use server"

import { and, eq, inArray, ne } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { intakeLoad, materialCategory, member, memberDelivery, site, type MemberDeliveryRow } from "@/db/schema"
import { audit, auditDiff } from "@/lib/audit"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole, type CurrentUser } from "@/lib/auth/session"
import {
  DELIVERY_FIELDS,
  DELIVERY_LINE_FIELDS,
  deliverySchema,
  deliveryValue,
  duplicateDeliveryWarning,
  memberDeliveryBlock,
  type DeliveryInput,
} from "@/lib/deliveries/definitions"
import { issuesToErrors, readLines } from "@/lib/records/lines"
import { isUnchanged, loadOwnRecord, restoreRecord, softDeleteRecord } from "@/lib/records/mutations"
import { notDeleted, recordScope } from "@/lib/records/query"
import { canEditRecord, oldDateWarning, reasonSchema, RECORDING_ROLES, type RecordFormState, type RecordWarning } from "@/lib/records/rules"
import { formValues } from "@/lib/users/validation"

/**
 * Member deliveries (DEL-01, DEL-02). A new entry can hold several materials for one
 * member; each line becomes its own delivery row, all saved in one transaction.
 * Editing changes one delivery (one line).
 */

const MODEL = "member_delivery"
const PATH = "/deliveries"

async function crossCheck(user: CurrentUser, input: DeliveryInput, previous: MemberDeliveryRow | null) {
  const errors: Record<string, string> = {}
  const ids = [...new Set(input.lines.map((l) => l.materialId))]
  const [[st], [m], materials, intake] = await Promise.all([
    db.select({ active: site.active }).from(site).where(eq(site.id, input.siteId)),
    db.select({ status: member.status, consentGiven: member.consentGiven, fullName: member.fullName }).from(member).where(eq(member.id, input.memberId)),
    db.select({ id: materialCategory.id, name: materialCategory.name, active: materialCategory.active }).from(materialCategory).where(inArray(materialCategory.id, ids)),
    input.intakeLoadId
      ? db.select({ siteId: intakeLoad.siteId }).from(intakeLoad).where(and(eq(intakeLoad.id, input.intakeLoadId), recordScope(user, intakeLoad)))
      : Promise.resolve([]),
  ])
  if (!st || (!st.active && previous?.siteId !== input.siteId)) errors.siteId = "Choose an active site from the list."
  // §7.1 / §12.3 apply to new deliveries; an edit that keeps the same member is allowed.
  if (!(previous && previous.memberId === input.memberId)) {
    const block = memberDeliveryBlock(m ?? null)
    if (block) errors.memberId = block
  } else if (!m) errors.memberId = "Choose a member from the list."
  input.lines.forEach((l, i) => {
    const mat = materials.find((x) => x.id === l.materialId)
    if (!mat || (!mat.active && previous?.materialId !== l.materialId)) errors[`lines.${i}.materialId`] = "Choose an active material from the list."
  })
  if (input.intakeLoadId) {
    const [row] = intake
    if (!row) errors.intakeLoadId = "Choose an intake from the list."
    else if (row.siteId !== input.siteId) errors.intakeLoadId = "That intake was received at a different site."
  }
  return { errors, materialName: (id: string) => materials.find((x) => x.id === id)?.name ?? "Material" }
}

export async function saveDelivery(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user = await requireRole(...RECORDING_ROLES)
  const values = formValues(formData, DELIVERY_FIELDS)
  const lines = readLines(formData, DELIVERY_LINE_FIELDS)
  values.lines = JSON.stringify(lines)
  const confirmed = formData.get("confirm") === "1"

  if (isSiteBound(user.role)) {
    if (!user.siteId) return { ok: false, message: "Your account has no site yet. Ask the administrator to set it.", values }
    values.siteId = user.siteId
  }

  const previous = id ? ((await loadOwnRecord(user, MODEL, id)) as MemberDeliveryRow | null) : null
  if (id && !previous) return { ok: false, message: "This delivery doesn't exist or isn't at your site.", values }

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

  const parsed = deliverySchema(undefined, previous ? 1 : 20).safeParse({ ...values, lines })
  if (!parsed.success) return { ok: false, fieldErrors: issuesToErrors(parsed.error), values }
  const input = parsed.data

  const { errors, materialName } = await crossCheck(user, input, previous)
  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors, values }

  if (!confirmed) {
    const dupes = await db
      .select({ materialId: memberDelivery.materialId, weightKg: memberDelivery.weightKg })
      .from(memberDelivery)
      .where(
        and(
          notDeleted(memberDelivery),
          eq(memberDelivery.memberId, input.memberId),
          eq(memberDelivery.deliveryDate, input.deliveryDate),
          inArray(memberDelivery.materialId, input.lines.map((l) => l.materialId)),
          previous ? ne(memberDelivery.id, previous.id) : undefined
        )
      )
    const matches = dupes
      .filter((d) => input.lines.some((l) => l.materialId === d.materialId && l.weightKg === d.weightKg))
      .map((d) => ({ materialName: materialName(d.materialId), weightKg: d.weightKg }))
    const warnings = [duplicateDeliveryWarning(matches), oldDateWarning(input.deliveryDate, user.role)].filter((w): w is RecordWarning => w !== null)
    if (warnings.length > 0) return { ok: false, warnings, values }
  }

  const rows = input.lines.map((l) => ({
    deliveryDate: input.deliveryDate,
    siteId: input.siteId,
    memberId: input.memberId,
    intakeLoadId: input.intakeLoadId,
    notes: input.notes,
    materialId: l.materialId,
    weightKg: l.weightKg,
    weightMethod: l.weightMethod,
    rateKesPerKg: l.rateKesPerKg,
    valueKes: deliveryValue(l.weightKg, l.rateKesPerKg),
  }))

  if (previous) {
    const data = rows[0]!
    if (isUnchanged(previous, data)) return { ok: true, message: "No changes to save.", id: previous.id }
    await db.transaction(async (tx) => {
      const [after] = await tx
        .update(memberDelivery)
        .set({ ...data, updatedAt: new Date(), updatedById: user.id })
        .where(eq(memberDelivery.id, previous.id))
        .returning()
      const diff = auditDiff(previous, after!)
      await audit(tx, { user, action: "update", model: MODEL, recordId: previous.id, changes: reason ? { ...diff, reason } : diff })
    })
    revalidatePath(PATH)
    return { ok: true, message: "Changes saved.", id: previous.id }
  }

  const ids = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(memberDelivery)
      .values(rows.map((r) => ({ ...r, createdById: user.id })))
      .returning()
    for (const row of inserted) await audit(tx, { user, action: "create", model: MODEL, recordId: row.id, before: null, after: row })
    return inserted.map((r) => r.id)
  })
  revalidatePath(PATH)
  return {
    ok: true,
    message: ids.length === 1 ? "Delivery saved." : `${ids.length} deliveries saved.`,
    id: ids[0],
    values: { deliveryDate: input.deliveryDate },
  }
}

export async function deleteDelivery(id: string, reason: string): Promise<RecordFormState> {
  const r = await softDeleteRecord(await requireRole(...RECORDING_ROLES), MODEL, id, reason, "delivery")
  if (r.ok) revalidatePath(PATH)
  return r
}

export async function restoreDelivery(id: string): Promise<RecordFormState> {
  const r = await restoreRecord(await requireRole("sys_admin"), MODEL, id, "delivery")
  if (r.ok) revalidatePath(PATH)
  return r
}
