import Link from "next/link"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadDisposalTripOptions } from "@/lib/disposal/queries"
import { loadSitesByType } from "@/lib/intake/queries"
import { ownSite } from "@/lib/records/page-helpers"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { todayNairobi } from "@/lib/time"
import { DisposalForm } from "../disposal-form"

export const metadata = { title: "Record disposal – Waste Records" }

export default async function NewDisposalPage() {
  const user = await requireRole(...RECORDING_ROLES)
  const [sites, trips, own] = await Promise.all([loadSitesByType(), loadDisposalTripOptions(user), ownSite(user)])
  const blocked = isSiteBound(user.role) && !own

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href="/disposal" className="text-footnote text-link hover:underline">← Disposal</Link>
        <h1 className="text-title-1">Record disposal</h1>
        <p className="text-callout text-muted-foreground">Residual waste taken to a dumpsite.</p>
      </div>
      {blocked ? (
        <p className="rounded-md border border-warning/40 bg-warning-bg p-4 text-callout">
          Your account has no site yet. Ask the administrator to set it.
        </p>
      ) : (
        <DisposalForm
          mode="create"
          defaults={{ siteId: sites.mrfs.length === 1 ? sites.mrfs[0]!.value : "" }}
          options={{ sites: sites.all.filter((s) => s.active), dumpsites: sites.dumpsites.filter((s) => s.active), trips }}
          fixedSiteName={own?.name ?? null}
          needsReason={false}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
