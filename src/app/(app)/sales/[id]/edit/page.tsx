import Link from "next/link"
import { notFound } from "next/navigation"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadSitesByType } from "@/lib/intake/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { canEditRecord, RECORDING_ROLES } from "@/lib/records/rules"
import { loadBuyerOptions, loadSale } from "@/lib/sales/queries"
import { loadMaterialOptions } from "@/lib/sorting/queries"
import { todayNairobi } from "@/lib/time"
import { SaleForm } from "../../sale-form"

export const metadata = { title: "Change sale – Waste Records" }

export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...RECORDING_ROLES)
  if (!isUuid(id)) notFound()
  const row = await loadSale(user, id)
  if (!row) notFound()
  const decision = canEditRecord(user, row)
  const [sites, buyers, materials] = await Promise.all([loadSitesByType(), loadBuyerOptions(row.buyerId), loadMaterialOptions(row.lines.map((l) => l.materialId))])

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href={`/sales/${id}`} className="text-footnote text-link hover:underline">← Sale details</Link>
        <h1 className="text-title-1">Change sale</h1>
      </div>
      {!decision.allowed ? (
        <p className="rounded-md border p-4 text-callout">{decision.reason}</p>
      ) : (
        <SaleForm
          mode="edit"
          saleId={id}
          defaults={{
            saleDate: row.saleDate,
            siteId: row.siteId,
            buyerId: row.buyerId,
            referenceNo: row.referenceNo ?? "",
            paymentStatus: row.paymentStatus,
            paymentMethod: row.paymentMethod ?? "",
            notes: row.notes ?? "",
            lines: JSON.stringify(row.lines.map((l) => ({ materialId: l.materialId, weightKg: l.weightKg, priceKesPerKg: l.priceKesPerKg }))),
          }}
          options={{ sites: sites.all.filter((s) => s.active || s.value === row.siteId), buyers: buyers.form, materials }}
          fixedSiteName={isSiteBound(user.role) ? row.siteName : null}
          needsReason={decision.needsReason}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
