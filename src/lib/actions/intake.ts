"use server"

import { and, eq, ne } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { intakeLoad, site, truckTrip, type IntakeLoadRow } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole, type CurrentUser } from "@/lib/auth/session"
import { findDuplicateIntakes, INTAKE_FIELDS, intakeDuplicateWarning, intakeSchema, type IntakeInput } from "@/lib/intake/definitions"
import { createRecord, isUnchanged, loadOwnRecord, restoreRecord, softDeleteRecord, updateRecord } from "@/lib/records/mutations"
import { notDeleted, recordScope } from "@/lib/records/query"
import { canEditRecord, oldDateWarning, reasonSchema, RECORDING_ROLES, type RecordFormState, type RecordWarning } from "@/lib/records/rules"
import { fieldErrorsOf, formValues } from "@/lib/users/validation"

/**
 * MRF intake (INT-01, INT-02; §7.1 route B; §7.3 duplicates). Same pattern as truck
 * trips: validate → cross-check → warnings (Save anyway) → write + audit.
 */

const MODEL = "intake_load"
const PATH = "/intake"

async function crossCheck(user: CurrentUser, input: IntakeInput, previous: IntakeLoadRow | null): Promise<Record<string, string>> {
  const errors: Record<string, string> = {}
  const [[receiving], [originRow]] = await Promise.all([
    db.select({ type: site.type, active: site.active }).from(site).where(eq(site.id, input.siteId)),
    input.originSiteId
      ? db.select({ type: site.type }).from(site).where(eq(site.id, input.originSiteId))
      : Promise.resolve([undefined]),
  ])
  if (!receiving || receiving.type !== "mrf") errors.siteId = "Intake is recorded at an MRF. Choose an MRF."
  else if (!receiving.active && previous?.siteId !== input.siteId) errors.siteId = "This MRF is deactivated."
  // §7.1: route B origin must be a dumpsite.
  if (input.originSiteId && originRow?.type !== "dumpsite") errors.originSiteId = "Route B loads come from a dumpsite. Choose Chakaleri, Riata or another dumpsite."

  if (input.truckTripId) {
    // INT-02: the trip must be one this user can see, not deleted, and going to this MRF.
    const [trip] = await db
      .select({ siteId: truckTrip.siteId })
      .from(truckTrip)
      .where(and(eq(truckTrip.id, input.truckTripId), recordScope(user, truckTrip)))
    if (!trip) errors.truckTripId = "Choose a truck trip from the list."
    else if (trip.siteId !== input.siteId) errors.truckTripId = "This trip went to a different site. Choose a trip to this MRF."
    else {
      const [taken] = await db
        .select({ id: intakeLoad.id })
        .from(intakeLoad)
        .where(
          and(
            eq(intakeLoad.truckTripId, input.truckTripId),
            notDeleted(intakeLoad),
            previous ? ne(intakeLoad.id, previous.id) : undefined
          )
        )
      if (taken) errors.truckTripId = "This trip is already linked to another intake."
    }
  }
  return errors
}

async function warningsFor(user: CurrentUser, input: IntakeInput, id: string | null): Promise<RecordWarning[]> {
  const sameDay = await db
    .select({ id: intakeLoad.id, siteId: intakeLoad.siteId, intakeDate: intakeLoad.intakeDate, intakeTime: intakeLoad.intakeTime, weightKg: intakeLoad.weightKg, route: intakeLoad.route })
    .from(intakeLoad)
    .where(and(notDeleted(intakeLoad), eq(intakeLoad.siteId, input.siteId), eq(intakeLoad.intakeDate, input.intakeDate)))
  return [
    intakeDuplicateWarning(findDuplicateIntakes({ ...input, id }, sameDay)),
    oldDateWarning(input.intakeDate, user.role),
  ].filter((w): w is RecordWarning => w !== null)
}

export async function saveIntake(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user = await requireRole(...RECORDING_ROLES)
  const values = formValues(formData, INTAKE_FIELDS)
  const confirmed = formData.get("confirm") === "1"

  if (isSiteBound(user.role)) {
    if (!user.siteId) return { ok: false, message: "Your account has no site yet. Ask the administrator to set it.", values }
    values.siteId = user.siteId
  }

  const previous = id ? ((await loadOwnRecord(user, MODEL, id)) as IntakeLoadRow | null) : null
  if (id && !previous) return { ok: false, message: "This intake doesn't exist or isn't at your site.", values }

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

  const parsed = intakeSchema().safeParse(values)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values }
  const input = parsed.data

  const errors = await crossCheck(user, input, previous)
  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors, values }

  if (!confirmed) {
    const warnings = await warningsFor(user, input, id)
    if (warnings.length > 0) return { ok: false, warnings, values }
  }

  const data = {
    intakeDate: input.intakeDate,
    intakeTime: input.intakeTime,
    siteId: input.siteId,
    route: input.route,
    sourceType: input.sourceType,
    truckTripId: input.truckTripId,
    originSiteId: input.originSiteId,
    weightKg: input.weightKg,
    weightMethod: input.weightMethod,
    notes: input.notes,
  }

  try {
    if (!previous) {
      const newId = await createRecord(user, MODEL, data)
      revalidatePath(PATH)
      return { ok: true, message: "Intake saved.", id: newId, values: { intakeDate: input.intakeDate } }
    }
    if (isUnchanged(previous, data)) return { ok: true, message: "No changes to save.", id: previous.id }
    await updateRecord(user, MODEL, previous, data, reason)
  } catch (e) {
    // Two people linking the same trip at once: the unique index catches the second.
    if ((e as { code?: string }).code === "23505") {
      return { ok: false, fieldErrors: { truckTripId: "This trip is already linked to another intake." }, values }
    }
    throw e
  }
  revalidatePath(PATH)
  return { ok: true, message: "Changes saved.", id: previous.id }
}

export async function deleteIntake(id: string, reason: string): Promise<RecordFormState> {
  const r = await softDeleteRecord(await requireRole(...RECORDING_ROLES), MODEL, id, reason, "intake")
  if (r.ok) revalidatePath(PATH)
  return r
}

export async function restoreIntake(id: string): Promise<RecordFormState> {
  const r = await restoreRecord(await requireRole("sys_admin"), MODEL, id, "intake")
  if (r.ok) revalidatePath(PATH)
  return r
}
