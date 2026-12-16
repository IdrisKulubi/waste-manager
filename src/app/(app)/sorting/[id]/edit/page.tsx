import Link from "next/link"
import { notFound } from "next/navigation"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadSitesByType } from "@/lib/intake/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { canEditRecord, RECORDING_ROLES } from "@/lib/records/rules"
import { loadIntakeOptions, loadMaterialOptions, loadSortingBatch } from "@/lib/sorting/queries"
import { todayNairobi } from "@/lib/time"
import { SortingForm } from "../../sorting-form"

export const metadata = { title: "Change sorting batch – Waste Records" }

export default async function EditSortingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...RECORDING_ROLES)
  if (!isUuid(id)) notFound()
  const batch = await loadSortingBatch(user, id)
  if (!batch) notFound()
  const decision = canEditRecord(user, batch)
  const [sites, materials, intakes] = await Promise.all([
    loadSitesByType(),
    loadMaterialOptions(batch.lines.map((l) => l.materialId)),
    loadIntakeOptions(user, batch.intakeLoadId),
  ])

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href={`/sorting/${id}`} className="text-footnote text-link hover:underline">← Batch details</Link>
        <h1 className="text-title-1">Change sorting batch</h1>
      </div>
      {!decision.allowed ? (
        <p className="rounded-md border p-4 text-callout">{decision.reason}</p>
      ) : (
        <SortingForm
          mode="edit"
          batchId={id}
          defaults={{
            sortDate: batch.sortDate,
            siteId: batch.siteId,
            intakeLoadId: batch.intakeLoadId ?? "",
            residualKg: batch.residualKg,
            residualMethod: batch.residualMethod ?? "",
            notes: batch.notes ?? "",
            lines: JSON.stringify(batch.lines.map((l) => ({ materialId: l.materialId, weightKg: l.weightKg, weightMethod: l.weightMethod }))),
          }}
          options={{ mrfs: sites.mrfs.filter((s) => s.active || s.value === batch.siteId), materials, intakes }}
          fixedSiteId={isSiteBound(user.role) ? batch.siteId : null}
          fixedSiteName={isSiteBound(user.role) ? batch.siteName : null}
          needsReason={decision.needsReason}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
