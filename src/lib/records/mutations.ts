import "server-only"
import { and, eq } from "drizzle-orm"
import db from "@/db/drizzle"
import { disposal, intakeLoad, memberDelivery, sale, sortingBatch, truckTrip } from "@/db/schema"
import { audit, auditDiff } from "@/lib/audit"
import type { CurrentUser } from "@/lib/auth/session"
import { recordScope } from "./query"
import { canDeleteRecord, canRestoreRecord, reasonSchema, type RecordFormState } from "./rules"

/**
 * Shared writes for every operational record type: load-for-edit (scoped),
 * soft delete with a reason (DQ-04) and admin restore. Each record's server
 * actions call these after their own requireRole().
 */

export const OPERATIONAL_TABLES = {
  truck_trip: truckTrip,
  intake_load: intakeLoad,
  disposal,
  sorting_batch: sortingBatch,
  sale,
  member_delivery: memberDelivery,
} as const
export type OperationalModel = keyof typeof OPERATIONAL_TABLES

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// These tables share the record columns (site, audit, soft delete); typing them as one keeps Drizzle happy.
const tableOf = (model: OperationalModel) => OPERATIONAL_TABLES[model] as unknown as typeof truckTrip

/** The stored row, if the user's site scope allows it (deleted rows included). */
export async function loadOwnRecord(user: CurrentUser, model: OperationalModel, id: string) {
  if (!UUID_RE.test(id)) return null
  const t = tableOf(model)
  const [row] = await db
    .select()
    .from(t)
    .where(and(eq(t.id, id), recordScope(user, t, { includeDeleted: true })))
    .limit(1)
  return (row ?? null) as (Record<string, unknown> & { id: string; siteId: string; createdById: string; createdAt: Date; isDeleted: boolean; deletedReason: string | null }) | null
}

export async function softDeleteRecord(
  user: CurrentUser,
  model: OperationalModel,
  id: string,
  reasonText: string,
  noun: string
): Promise<RecordFormState> {
  const previous = await loadOwnRecord(user, model, id)
  if (!previous) return { ok: false, message: `This ${noun} doesn't exist or isn't at your site.` }
  const decision = canDeleteRecord(user, previous)
  if (!decision.allowed) return { ok: false, message: decision.reason }
  const r = reasonSchema.safeParse(reasonText)
  if (!r.success) return { ok: false, fieldErrors: { reason: r.error.issues[0]!.message } }

  const t = tableOf(model)
  await db.transaction(async (tx) => {
    await tx.update(t).set({ isDeleted: true, deletedReason: r.data, deletedAt: new Date(), deletedById: user.id }).where(eq(t.id, id))
    await audit(tx, { user, action: "delete", model, recordId: id, changes: { reason: r.data, before: auditDiff(previous, null).before } })
  })
  return { ok: true, message: `${noun[0]!.toUpperCase()}${noun.slice(1)} deleted.` }
}

export async function restoreRecord(user: CurrentUser, model: OperationalModel, id: string, noun: string): Promise<RecordFormState> {
  const previous = await loadOwnRecord(user, model, id)
  if (!previous || !canRestoreRecord(user, previous)) return { ok: false, message: `Only deleted ${noun}s can be restored.` }

  const t = tableOf(model)
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(t)
        .set({ isDeleted: false, deletedReason: null, deletedAt: null, deletedById: null, updatedAt: new Date(), updatedById: user.id })
        .where(eq(t.id, id))
      await audit(tx, { user, action: "restore", model, recordId: id, changes: { deletedReason: previous.deletedReason } })
    })
  } catch (e) {
    // e.g. an intake whose truck trip has since been received by another intake.
    if ((e as { code?: string }).code === "23505") {
      return { ok: false, message: `Can't restore: another ${noun} now uses the same truck trip.` }
    }
    throw e
  }
  return { ok: true, message: `${noun[0]!.toUpperCase()}${noun.slice(1)} restored.` }
}

/** Update + audit (with the admin's reason, if any) in one transaction. */
export async function updateRecord(
  user: CurrentUser,
  model: OperationalModel,
  previous: Record<string, unknown> & { id: string },
  data: Record<string, unknown>,
  reason: string | null
): Promise<void> {
  const t = tableOf(model)
  await db.transaction(async (tx) => {
    const [after] = await tx
      .update(t)
      .set({ ...data, updatedAt: new Date(), updatedById: user.id })
      .where(eq(t.id, previous.id))
      .returning()
    const diff = auditDiff(previous, after as Record<string, unknown>)
    await audit(tx, { user, action: "update", model, recordId: previous.id, changes: reason ? { ...diff, reason } : diff })
  })
}

/** Insert + audit in one transaction; returns the new id. */
export async function createRecord(user: CurrentUser, model: OperationalModel, data: Record<string, unknown>): Promise<string> {
  const t = tableOf(model)
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(t)
      .values({ ...data, createdById: user.id } as typeof truckTrip.$inferInsert)
      .returning()
    await audit(tx, { user, action: "create", model, recordId: row!.id, before: null, after: row })
    return row!.id
  })
}

/** True when `data` matches the stored row (times compared as HH:MM). */
export function isUnchanged(previous: Record<string, unknown>, data: Record<string, unknown>): boolean {
  return Object.keys(data).every((k) => {
    let before = previous[k]
    if (typeof before === "string" && /^\d{2}:\d{2}:\d{2}$/.test(before)) before = before.slice(0, 5)
    return String(before ?? "") === String(data[k] ?? "")
  })
}
