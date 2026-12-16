"use server"

import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { member, memberPayment } from "@/db/schema"
import { audit, auditDiff } from "@/lib/audit"
import { requireRole } from "@/lib/auth/session"
import { MEMBER_PAYMENT_FIELDS, memberPaymentSchema, PAYMENT_ROLES, paymentEditDecision } from "@/lib/payments/definitions"
import { issuesToErrors } from "@/lib/records/lines"
import { isUnchanged } from "@/lib/records/mutations"
import { reasonSchema, type RecordFormState } from "@/lib/records/rules"
import { formValues } from "@/lib/users/validation"

/** Payments to members (MEM-04). Cooperative administrator and system administrator only. */

const MODEL = "member_payment"
const PATH = "/payments"
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function loadRow(id: string) {
  // One row by id, deleted ones included on purpose (delete/restore checks); lists use paymentWhere / notDeleted.
  if (!UUID_RE.test(id)) return null
  const [row] = await db.select().from(memberPayment).where(eq(memberPayment.id, id)).limit(1)
  return row ?? null
}

export async function savePayment(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user = await requireRole(...PAYMENT_ROLES)
  const values = formValues(formData, MEMBER_PAYMENT_FIELDS)

  const previous = id ? await loadRow(id) : null
  if (id && !previous) return { ok: false, message: "This payment doesn't exist.", values }

  let reason: string | null = null
  if (previous) {
    const d = paymentEditDecision(user.role, previous.isDeleted)
    if (!d.allowed) return { ok: false, message: d.reason, values }
    if (d.needsReason) {
      const r = reasonSchema.safeParse(values.reason)
      if (!r.success) return { ok: false, fieldErrors: { reason: r.error.issues[0]!.message }, values }
      reason = r.data
    }
  }

  const parsed = memberPaymentSchema().safeParse(values)
  if (!parsed.success) return { ok: false, fieldErrors: issuesToErrors(parsed.error), values }
  const input = parsed.data

  const [m] = await db.select({ id: member.id }).from(member).where(eq(member.id, input.memberId))
  if (!m) return { ok: false, fieldErrors: { memberId: "Choose a member from the list." }, values }

  if (previous && isUnchanged(previous, input)) return { ok: true, message: "No changes to save.", id: previous.id }

  const savedId = await db.transaction(async (tx) => {
    if (!previous) {
      const [row] = await tx.insert(memberPayment).values({ ...input, createdById: user.id }).returning()
      await audit(tx, { user, action: "create", model: MODEL, recordId: row!.id, before: null, after: row })
      return row!.id
    }
    const [after] = await tx.update(memberPayment).set({ ...input, updatedAt: new Date(), updatedById: user.id }).where(eq(memberPayment.id, previous.id)).returning()
    const diff = auditDiff(previous, after!)
    await audit(tx, { user, action: "update", model: MODEL, recordId: previous.id, changes: reason ? { ...diff, reason } : diff })
    return previous.id
  })
  revalidatePath(PATH)
  return previous ? { ok: true, message: "Changes saved.", id: savedId } : { ok: true, message: "Payment saved.", id: savedId, values: { paymentDate: input.paymentDate } }
}

export async function deletePayment(id: string, reasonText: string): Promise<RecordFormState> {
  const user = await requireRole(...PAYMENT_ROLES)
  const previous = await loadRow(id)
  if (!previous) return { ok: false, message: "This payment doesn't exist." }
  const d = paymentEditDecision(user.role, previous.isDeleted)
  if (!d.allowed) return { ok: false, message: d.reason }
  const r = reasonSchema.safeParse(reasonText)
  if (!r.success) return { ok: false, fieldErrors: { reason: r.error.issues[0]!.message } }
  await db.transaction(async (tx) => {
    await tx.update(memberPayment).set({ isDeleted: true, deletedReason: r.data, deletedAt: new Date(), deletedById: user.id }).where(eq(memberPayment.id, id))
    await audit(tx, { user, action: "delete", model: MODEL, recordId: id, changes: { reason: r.data, before: auditDiff(previous, null).before } })
  })
  revalidatePath(PATH)
  return { ok: true, message: "Payment deleted." }
}

export async function restorePayment(id: string): Promise<RecordFormState> {
  const user = await requireRole("sys_admin")
  const previous = await loadRow(id)
  if (!previous?.isDeleted) return { ok: false, message: "Only deleted payments can be restored." }
  await db.transaction(async (tx) => {
    await tx
      .update(memberPayment)
      .set({ isDeleted: false, deletedReason: null, deletedAt: null, deletedById: null, updatedAt: new Date(), updatedById: user.id })
      .where(eq(memberPayment.id, id))
    await audit(tx, { user, action: "restore", model: MODEL, recordId: id, changes: { deletedReason: previous.deletedReason } })
  })
  revalidatePath(PATH)
  return { ok: true, message: "Payment restored." }
}
