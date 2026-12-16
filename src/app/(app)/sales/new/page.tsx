import Link from "next/link"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadSitesByType } from "@/lib/intake/queries"
import { ownSite } from "@/lib/records/page-helpers"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { loadBuyerOptions } from "@/lib/sales/queries"
import { loadMaterialOptions } from "@/lib/sorting/queries"
import { todayNairobi } from "@/lib/time"
import { SaleForm } from "../sale-form"

export const metadata = { title: "Record sale – Waste Records" }

export default async function NewSalePage() {
  const user = await requireRole(...RECORDING_ROLES)
  const [sites, buyers, materials, own] = await Promise.all([loadSitesByType(), loadBuyerOptions(), loadMaterialOptions(), ownSite(user)])
  const blocked = isSiteBound(user.role) && !own

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/sales" className="text-footnote text-link hover:underline">← Sales</Link>
        <h1 className="text-title-1">Record sale</h1>
        <p className="text-callout text-muted-foreground">One entry per receipt, invoice or delivery note.</p>
      </div>
      {blocked ? (
        <p className="rounded-md border border-warning/40 bg-warning-bg p-4 text-callout">Your account has no site yet. Ask the administrator to set it.</p>
      ) : buyers.form.length === 0 ? (
        <p className="rounded-md border border-warning/40 bg-warning-bg p-4 text-callout">No buyers are listed yet. The administrator adds them under Reference lists.</p>
      ) : (
        <SaleForm
          mode="create"
          defaults={{ siteId: sites.mrfs.length === 1 ? sites.mrfs[0]!.value : "" }}
          options={{ sites: sites.all.filter((s) => s.active), buyers: buyers.form, materials }}
          fixedSiteName={own?.name ?? null}
          needsReason={false}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
