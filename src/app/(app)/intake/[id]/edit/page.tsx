import Link from "next/link"
import { notFound } from "next/navigation"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadIntake, loadIntakeTripOptions, loadSitesByType } from "@/lib/intake/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { canEditRecord, RECORDING_ROLES } from "@/lib/records/rules"
import { todayNairobi } from "@/lib/time"
import { IntakeForm } from "../../intake-form"

export const metadata = { title: "Change MRF intake – Waste Records" }

export default async function EditIntakePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...RECORDING_ROLES)
  if (!isUuid(id)) notFound()
  const row = await loadIntake(user, id)
  if (!row) notFound()
  const decision = canEditRecord(user, row)
  const [sites, trips] = await Promise.all([loadSitesByType(), loadIntakeTripOptions(user, row.truckTripId)])
  const keep = (s: { value: string; active: boolean }) => s.active || s.value === row.siteId || s.value === row.originSiteId

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href={`/intake/${id}`} className="text-footnote text-link hover:underline">← Intake details</Link>
        <h1 className="text-title-1">Change MRF intake</h1>
      </div>
      {!decision.allowed ? (
        <p className="rounded-md border p-4 text-callout">{decision.reason}</p>
      ) : (
        <IntakeForm
          mode="edit"
          intakeId={id}
          defaults={{
            intakeDate: row.intakeDate,
            intakeTime: row.intakeTime.slice(0, 5),
            siteId: row.siteId,
            route: row.route,
            sourceType: row.sourceType,
            truckTripId: row.truckTripId ?? "",
            originSiteId: row.originSiteId ?? "",
            weightKg: row.weightKg,
            weightMethod: row.weightMethod,
            notes: row.notes ?? "",
          }}
          options={{ mrfs: sites.mrfs.filter(keep), dumpsites: sites.dumpsites.filter(keep), trips }}
          fixedSiteId={isSiteBound(user.role) ? row.siteId : null}
          fixedSiteName={isSiteBound(user.role) ? row.siteName : null}
          needsReason={decision.needsReason}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
