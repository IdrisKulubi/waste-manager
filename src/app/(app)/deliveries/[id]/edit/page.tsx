import Link from "next/link"
import { notFound } from "next/navigation"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadDelivery } from "@/lib/deliveries/queries"
import { loadSitesByType } from "@/lib/intake/queries"
import { loadMemberPicker } from "@/lib/members/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { canEditRecord, RECORDING_ROLES } from "@/lib/records/rules"
import { loadIntakeOptions, loadMaterialOptions } from "@/lib/sorting/queries"
import { todayNairobi } from "@/lib/time"
import { DeliveryForm } from "../../delivery-form"

export const metadata = { title: "Change delivery – Waste Records" }

export default async function EditDeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...RECORDING_ROLES)
  if (!isUuid(id)) notFound()
  const row = await loadDelivery(user, id)
  if (!row) notFound()
  const decision = canEditRecord(user, row)
  const [sites, members, materials, intakes] = await Promise.all([
    loadSitesByType(),
    loadMemberPicker(row.memberId),
    loadMaterialOptions([row.materialId]),
    loadIntakeOptions(user, row.intakeLoadId),
  ])

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href={`/deliveries/${id}`} className="text-footnote text-link hover:underline">← Delivery details</Link>
        <h1 className="text-title-1">Change delivery</h1>
      </div>
      {!decision.allowed ? (
        <p className="rounded-md border p-4 text-callout">{decision.reason}</p>
      ) : (
        <DeliveryForm
          mode="edit"
          deliveryId={id}
          defaults={{
            deliveryDate: row.deliveryDate,
            siteId: row.siteId,
            memberId: row.memberId,
            intakeLoadId: row.intakeLoadId ?? "",
            notes: row.notes ?? "",
            lines: JSON.stringify([{ materialId: row.materialId, weightKg: row.weightKg, weightMethod: row.weightMethod, rateKesPerKg: row.rateKesPerKg ?? "" }]),
          }}
          options={{ sites: sites.all.filter((s) => s.active || s.value === row.siteId), members: members.form, materials, intakes }}
          fixedSiteId={isSiteBound(user.role) ? row.siteId : null}
          fixedSiteName={isSiteBound(user.role) ? row.siteName : null}
          needsReason={decision.needsReason}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
