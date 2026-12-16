import Link from "next/link"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadSitesByType } from "@/lib/intake/queries"
import { loadMemberPicker } from "@/lib/members/queries"
import { ownSite } from "@/lib/records/page-helpers"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { loadIntakeOptions, loadMaterialOptions } from "@/lib/sorting/queries"
import { todayNairobi } from "@/lib/time"
import { DeliveryForm } from "../delivery-form"

export const metadata = { title: "Record delivery – Waste Records" }

export default async function NewDeliveryPage() {
  const user = await requireRole(...RECORDING_ROLES)
  const [sites, members, materials, intakes, own] = await Promise.all([
    loadSitesByType(),
    loadMemberPicker(),
    loadMaterialOptions(),
    loadIntakeOptions(user),
    ownSite(user),
  ])
  const blocked = isSiteBound(user.role) && !own

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/deliveries" className="text-footnote text-link hover:underline">← Deliveries</Link>
        <h1 className="text-title-1">Record member delivery</h1>
        <p className="text-callout text-muted-foreground">What one member brought, one row per material.</p>
      </div>
      {blocked ? (
        <p className="rounded-md border border-warning/40 bg-warning-bg p-4 text-callout">Your account has no site yet. Ask the administrator to set it.</p>
      ) : (
        <DeliveryForm
          mode="create"
          defaults={{ siteId: own?.id ?? (sites.mrfs.length === 1 ? sites.mrfs[0]!.value : "") }}
          options={{ sites: sites.all.filter((s) => s.active), members: members.form, materials, intakes }}
          fixedSiteId={own?.id ?? null}
          fixedSiteName={own?.name ?? null}
          needsReason={false}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
