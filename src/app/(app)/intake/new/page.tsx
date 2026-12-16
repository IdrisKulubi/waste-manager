import Link from "next/link"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadIntakeTripOptions, loadSitesByType } from "@/lib/intake/queries"
import { ownSite } from "@/lib/records/page-helpers"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { todayNairobi } from "@/lib/time"
import { IntakeForm } from "../intake-form"

export const metadata = { title: "Record MRF intake – Waste Records" }

export default async function NewIntakePage() {
  const user = await requireRole(...RECORDING_ROLES)
  const [sites, trips, own] = await Promise.all([loadSitesByType(), loadIntakeTripOptions(user), ownSite(user)])
  const blocked = isSiteBound(user.role) && (!own || own.type !== "mrf")

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href="/intake" className="text-footnote text-link hover:underline">← MRF intake</Link>
        <h1 className="text-title-1">Record MRF intake</h1>
        <p className="text-callout text-muted-foreground">One entry per load received at the MRF.</p>
      </div>
      {blocked ? (
        <p className="rounded-md border border-warning/40 bg-warning-bg p-4 text-callout">
          Intake is recorded at an MRF, and your account isn&apos;t linked to one. Ask the administrator to check your site.
        </p>
      ) : (
        <IntakeForm
          mode="create"
          defaults={{ route: "A", sourceType: "truck_trip" }}
          options={{
            mrfs: sites.mrfs.filter((s) => s.active),
            dumpsites: sites.dumpsites.filter((s) => s.active),
            trips,
          }}
          fixedSiteId={own?.id ?? null}
          fixedSiteName={own?.name ?? null}
          needsReason={false}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
