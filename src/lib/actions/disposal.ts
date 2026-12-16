"use server"

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { disposal, site, truckTrip, type DisposalRow } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole, type CurrentUser } from "@/lib/auth/session"
import { DISPOSAL_FIELDS, disposalDuplicateWarning, disposalSchema, findDuplicateDisposals, type DisposalInput } from "@/lib/disposal/definitions"
import { createRecord, isUnchanged, loadOwnRecord, restoreRecord, softDeleteRecord, updateRecord } from "@/lib/records/mutations"
import { notDeleted, recordScope } from "@/lib/records/query"
import { canEditRecord, oldDateWarning, reasonSchema, RECORDING_ROLES, type RecordFormState, type RecordWarning } from "@/lib/records/rules"
import { fieldErrorsOf, formValues } from "@/lib/users/validation"

/** Disposal (DSP-01; §7.1 dumpsite only; §7.3 duplicates). Same pattern as truck trips. */

const MODEL = "disposal"
const PATH = "/disposal"

async function crossCheck(user: CurrentUser, input: DisposalInput, previous: DisposalRow | null): Promise<Record<string, string>> {
  const errors: Record<string, string> = {}
  const [[own], [dump]] = await Promise.all([
    db.select({ active: site.active }).from(site).where(eq(site.id, input.siteId)),
    db.select({ type: site.type, active: site.active }).from(site).where(eq(site.id, input.disposalSiteId)),
  ])
  if (!own || (!own.active && previous?.siteId !== input.siteId)) errors.siteId = "Choose an active site from the list."
  // §7.1: the disposal site must be a dumpsite.
  if (!dump || dump.type !== "dumpsite") errors.disposalSiteId = "Waste is disposed at a dumpsite. Choose Chakaleri, Riata or another dumpsite."
  else if (!dump.active && previous?.disposalSiteId !== input.disposalSiteId) errors.disposalSiteId = "This dumpsite is deactivated."

  if (input.truckTripId) {
    const [trip] = await db
      .select({ siteId: truckTrip.siteId })
      .from(truckTrip)
      .where(and(eq(truckTrip.id, input.truckTripId), recordScope(user, truckTrip)))
    if (!trip) errors.truckTripId = "Choose a truck trip from the list."
    else if (trip.siteId !== input.disposalSiteId) errors.truckTripId = "This trip went to a different site. Choose a trip to this dumpsite."
  }
  return errors
}

async function warningsFor(user: CurrentUser, input: DisposalInput, id: string | null): Promise<RecordWarning[]> {
  const sameDay = await db
    .select({ id: disposal.id, disposalSiteId: disposal.disposalSiteId, disposalDate: disposal.disposalDate, weightKg: disposal.weightKg, source: disposal.source })
    .from(disposal)
    .where(and(notDeleted(disposal), eq(disposal.disposalSiteId, input.disposalSiteId), eq(disposal.disposalDate, input.disposalDate)))
  return [
    disposalDuplicateWarning(findDuplicateDisposals({ ...input, id }, sameDay).length),
    oldDateWarning(input.disposalDate, user.role),
  ].filter((w): w is RecordWarning => w !== null)
}

export async function saveDisposal(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user = await requireRole(...RECORDING_ROLES)
  const values = formValues(formData, DISPOSAL_FIELDS)
  const confirmed = formData.get("confirm") === "1"

  if (isSiteBound(user.role)) {
    if (!user.siteId) return { ok: false, message: "Your account has no site yet. Ask the administrator to set it.", values }
    values.siteId = user.siteId
  }

  const previous = id ? ((await loadOwnRecord(user, MODEL, id)) as DisposalRow | null) : null
  if (id && !previous) return { ok: false, message: "This disposal doesn't exist or isn't at your site.", values }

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

  const parsed = disposalSchema().safeParse(values)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values }
  const input = parsed.data

  const errors = await crossCheck(user, input, previous)
  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors, values }

  if (!confirmed) {
    const warnings = await warningsFor(user, input, id)
    if (warnings.length > 0) return { ok: false, warnings, values }
  }

  const data = {
    disposalDate: input.disposalDate,
    siteId: input.siteId,
    disposalSiteId: input.disposalSiteId,
    source: input.source,
    truckTripId: input.truckTripId,
    weightKg: input.weightKg,
    weightMethod: input.weightMethod,
    notes: input.notes,
  }

  if (!previous) {
    const newId = await createRecord(user, MODEL, data)
    revalidatePath(PATH)
    return { ok: true, message: "Disposal saved.", id: newId, values: { disposalDate: input.disposalDate } }
  }
  if (isUnchanged(previous, data)) return { ok: true, message: "No changes to save.", id: previous.id }
  await updateRecord(user, MODEL, previous, data, reason)
  revalidatePath(PATH)
  return { ok: true, message: "Changes saved.", id: previous.id }
}

export async function deleteDisposal(id: string, reason: string): Promise<RecordFormState> {
  const r = await softDeleteRecord(await requireRole(...RECORDING_ROLES), MODEL, id, reason, "disposal")
  if (r.ok) revalidatePath(PATH)
  return r
}

export async function restoreDisposal(id: string): Promise<RecordFormState> {
  const r = await restoreRecord(await requireRole("sys_admin"), MODEL, id, "disposal")
  if (r.ok) revalidatePath(PATH)
  return r
}
