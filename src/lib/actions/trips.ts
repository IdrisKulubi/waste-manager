"use server"

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { site, subCounty, truckTrip, vehicle, ward } from "@/db/schema"
import { audit, auditDiff } from "@/lib/audit"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole, type CurrentUser } from "@/lib/auth/session"
import { notDeleted, recordScope } from "@/lib/records/query"
import {
  canDeleteRecord,
  canEditRecord,
  canRestoreRecord,
  oldDateWarning,
  reasonSchema,
  RECORDING_ROLES,
  type RecordFormState,
  type RecordWarning,
} from "@/lib/records/rules"
import {
  capacityWarning,
  duplicateWarning,
  findDuplicateTrips,
  TRIP_FIELDS,
  truckTripSchema,
  type TruckTripInput,
} from "@/lib/trips/definitions"
import { fieldErrorsOf, formValues } from "@/lib/users/validation"

/**
 * Record, change, soft-delete and restore truck trips (TRK-01, TRK-03, DQ-01…DQ-04).
 * Every write runs in one transaction with its audit entry. Warnings (duplicate,
 * over capacity, old date) come back to the form; "Save anyway" re-submits with confirm=1.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MODEL = "truck_trip"

async function recorder(): Promise<CurrentUser> {
  return requireRole(...RECORDING_ROLES)
}

/** The row as stored, for permission checks and audit snapshots (scoped to the user's site). */
async function existingTrip(user: CurrentUser, id: string) {
  if (!UUID_RE.test(id)) return null
  const [row] = await db
    .select()
    .from(truckTrip)
    .where(and(eq(truckTrip.id, id), recordScope(user, truckTrip, { includeDeleted: true })))
    .limit(1)
  return row ?? null
}

/** Reference checks the schema can't do: items exist, are active, and fit together. */
async function crossCheck(
  input: TruckTripInput,
  previous: { vehicleId: string; siteId: string } | null
): Promise<{ errors: Record<string, string>; capacityKg: string | null }> {
  const errors: Record<string, string> = {}
  const [[v], [s], [sc], [w]] = await Promise.all([
    db.select({ active: vehicle.active, cap: vehicle.capacityKg }).from(vehicle).where(eq(vehicle.id, input.vehicleId)),
    db.select({ active: site.active }).from(site).where(eq(site.id, input.siteId)),
    db.select({ active: subCounty.active }).from(subCounty).where(eq(subCounty.id, input.originSubCountyId)),
    input.originWardId
      ? db.select({ subCountyId: ward.subCountyId }).from(ward).where(eq(ward.id, input.originWardId))
      : Promise.resolve([undefined]),
  ])
  if (!v || (!v.active && previous?.vehicleId !== input.vehicleId)) errors.vehicleId = "Choose an active vehicle from the list."
  if (!s || (!s.active && previous?.siteId !== input.siteId)) errors.siteId = "Choose an active site from the list."
  if (!sc) errors.originSubCountyId = "Choose a sub-county from the list."
  if (input.originWardId && (!w || w.subCountyId !== input.originSubCountyId)) {
    errors.originWardId = "This ward is not in the chosen sub-county."
  }
  return { errors, capacityKg: v?.cap ?? null }
}

async function warningsFor(
  user: CurrentUser,
  input: TruckTripInput,
  id: string | null,
  capacityKg: string | null
): Promise<RecordWarning[]> {
  const sameDay = await db
    .select({ id: truckTrip.id, vehicleId: truckTrip.vehicleId, siteId: truckTrip.siteId, tripDate: truckTrip.tripDate, arrivalTime: truckTrip.arrivalTime })
    .from(truckTrip)
    .where(
      and(
        notDeleted(truckTrip),
        eq(truckTrip.vehicleId, input.vehicleId),
        eq(truckTrip.siteId, input.siteId),
        eq(truckTrip.tripDate, input.tripDate)
      )
    )
  return [
    duplicateWarning(findDuplicateTrips({ ...input, id }, sameDay)),
    capacityWarning(input.weightKg, capacityKg),
    oldDateWarning(input.tripDate, user.role),
  ].filter((w): w is RecordWarning => w !== null)
}

/** Create (id = null) or change a trip. Bound with .bind(null, id) for edits. */
export async function saveTrip(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user = await recorder()
  const values = formValues(formData, TRIP_FIELDS)
  const confirmed = formData.get("confirm") === "1"

  // §7.1: a site-bound user can only record at their own site.
  if (isSiteBound(user.role)) {
    if (!user.siteId) return { ok: false, message: "Your account has no site yet. Ask the administrator to set it.", values }
    values.siteId = user.siteId
  }

  const previous = id ? await existingTrip(user, id) : null
  if (id && !previous) return { ok: false, message: "This trip doesn't exist or isn't at your site.", values }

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

  const parsed = truckTripSchema().safeParse(values)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values }
  const input = parsed.data

  const { errors, capacityKg } = await crossCheck(input, previous)
  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors, values }

  if (!confirmed) {
    const warnings = await warningsFor(user, input, id, capacityKg)
    if (warnings.length > 0) return { ok: false, warnings, values }
  }

  const data = {
    tripDate: input.tripDate,
    arrivalTime: input.arrivalTime,
    vehicleId: input.vehicleId,
    driverName: input.driverName,
    originSubCountyId: input.originSubCountyId,
    originWardId: input.originWardId,
    siteId: input.siteId,
    loadType: input.loadType,
    weightKg: input.weightKg,
    weightMethod: input.weightMethod,
    notes: input.notes,
  }

  if (!previous) {
    const created = await db.transaction(async (tx) => {
      const [row] = await tx.insert(truckTrip).values({ ...data, createdById: user.id }).returning()
      await audit(tx, { user, action: "create", model: MODEL, recordId: row!.id, before: null, after: row })
      return row!
    })
    revalidatePath("/trips")
    return { ok: true, message: "Truck trip saved.", id: created.id, values: { tripDate: input.tripDate } }
  }

  // Compare in stored form ("14:30:00") so an untouched time isn't logged as a change.
  const unchanged = (Object.keys(data) as (keyof typeof data)[]).every((k) => {
    const before = k === "arrivalTime" ? previous.arrivalTime.slice(0, 5) : previous[k]
    return String(before ?? "") === String(data[k] ?? "")
  })
  if (unchanged) return { ok: true, message: "No changes to save.", id: previous.id }

  await db.transaction(async (tx) => {
    const [after] = await tx
      .update(truckTrip)
      .set({ ...data, updatedAt: new Date(), updatedById: user.id })
      .where(eq(truckTrip.id, previous.id))
      .returning()
    const diff = auditDiff(previous, after!)
    await audit(tx, { user, action: "update", model: MODEL, recordId: previous.id, changes: reason ? { ...diff, reason } : diff })
  })
  revalidatePath("/trips")
  return { ok: true, message: "Changes saved.", id: previous.id }
}

/** DQ-04: soft delete with a required reason. The row stays, hidden from lists and totals. */
export async function deleteTrip(id: string, reasonText: string): Promise<RecordFormState> {
  const user = await recorder()
  const previous = await existingTrip(user, id)
  if (!previous) return { ok: false, message: "This trip doesn't exist or isn't at your site." }
  const decision = canDeleteRecord(user, previous)
  if (!decision.allowed) return { ok: false, message: decision.reason }
  const r = reasonSchema.safeParse(reasonText)
  if (!r.success) return { ok: false, fieldErrors: { reason: r.error.issues[0]!.message } }

  await db.transaction(async (tx) => {
    await tx
      .update(truckTrip)
      .set({ isDeleted: true, deletedReason: r.data, deletedAt: new Date(), deletedById: user.id })
      .where(eq(truckTrip.id, id))
    await audit(tx, { user, action: "delete", model: MODEL, recordId: id, changes: { reason: r.data, before: auditDiff(previous, null).before } })
  })
  revalidatePath("/trips")
  return { ok: true, message: "Trip deleted." }
}

/** Administrators bring a deleted trip back (audited). */
export async function restoreTrip(id: string): Promise<RecordFormState> {
  const user = await requireRole("sys_admin")
  const previous = await existingTrip(user, id)
  if (!previous || !canRestoreRecord(user, previous)) return { ok: false, message: "Only deleted trips can be restored." }

  await db.transaction(async (tx) => {
    await tx
      .update(truckTrip)
      .set({ isDeleted: false, deletedReason: null, deletedAt: null, deletedById: null, updatedAt: new Date(), updatedById: user.id })
      .where(eq(truckTrip.id, id))
    await audit(tx, { user, action: "restore", model: MODEL, recordId: id, changes: { deletedReason: previous.deletedReason } })
  })
  revalidatePath("/trips")
  return { ok: true, message: "Trip restored." }
}
