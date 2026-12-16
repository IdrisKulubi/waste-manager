import Link from "next/link"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadSitesByType } from "@/lib/intake/queries"
import { ownSite } from "@/lib/records/page-helpers"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { loadIntakeOptions, loadMaterialOptions } from "@/lib/sorting/queries"
import { todayNairobi } from "@/lib/time"
import { SortingForm } from "../sorting-form"

export const metadata = { title: "Record sorting – Waste Records" }

export default async function NewSortingPage() {
  const user = await requireRole(...RECORDING_ROLES)
  const [sites, materials, intakes, own] = await Promise.all([loadSitesByType(), loadMaterialOptions(), loadIntakeOptions(user), ownSite(user)])
  const blocked = isSiteBound(user.role) && (!own || own.type !== "mrf")

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/sorting" className="text-footnote text-link hover:underline">← Sorting</Link>
        <h1 className="text-title-1">Record sorting</h1>
        <p className="text-callout text-muted-foreground">What was recovered from a sorting session, by material, and what was rejected.</p>
      </div>
      {blocked ? (
        <p className="rounded-md border border-warning/40 bg-warning-bg p-4 text-callout">
          Sorting is recorded at an MRF, and your account isn&apos;t linked to one. Ask the administrator to check your site.
        </p>
      ) : (
        <SortingForm
          mode="create"
          defaults={{}}
          options={{ mrfs: sites.mrfs.filter((s) => s.active), materials, intakes }}
          fixedSiteId={own?.id ?? null}
          fixedSiteName={own?.name ?? null}
          needsReason={false}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
