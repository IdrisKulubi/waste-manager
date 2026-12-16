import Link from "next/link"
import { notFound } from "next/navigation"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadDisposal, loadDisposalTripOptions } from "@/lib/disposal/queries"
import { loadSitesByType } from "@/lib/intake/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { canEditRecord, RECORDING_ROLES } from "@/lib/records/rules"
import { todayNairobi } from "@/lib/time"
import { DisposalForm } from "../../disposal-form"

export const metadata = { title: "Change disposal – Waste Records" }

export default async function EditDisposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...RECORDING_ROLES)
  if (!isUuid(id)) notFound()
  const row = await loadDisposal(user, id)
  if (!row) notFound()
  const decision = canEditRecord(user, row)
  const [sites, trips] = await Promise.all([loadSitesByType(), loadDisposalTripOptions(user, row.truckTripId)])
  const keep = (s: { value: string; active: boolean }) => s.active || s.value === row.siteId || s.value === row.disposalSiteId

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href={`/disposal/${id}`} className="text-footnote text-link hover:underline">← Disposal details</Link>
        <h1 className="text-title-1">Change disposal</h1>
      </div>
      {!decision.allowed ? (
        <p className="rounded-md border p-4 text-callout">{decision.reason}</p>
      ) : (
        <DisposalForm
          mode="edit"
          disposalId={id}
          defaults={{
            disposalDate: row.disposalDate,
            siteId: row.siteId,
            disposalSiteId: row.disposalSiteId,
            source: row.source,
            truckTripId: row.truckTripId ?? "",
            weightKg: row.weightKg,
            weightMethod: row.weightMethod,
            notes: row.notes ?? "",
          }}
          options={{ sites: sites.all.filter(keep), dumpsites: sites.dumpsites.filter(keep), trips }}
          fixedSiteName={isSiteBound(user.role) ? row.siteName : null}
          needsReason={decision.needsReason}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
