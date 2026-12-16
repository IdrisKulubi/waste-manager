import Link from "next/link"
import { eq } from "drizzle-orm"
import db from "@/db/drizzle"
import { site } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { loadTripFormOptions } from "@/lib/trips/queries"
import { todayNairobi } from "@/lib/time"
import { TripForm } from "../trip-form"

export const metadata = { title: "Record truck trip – Waste Records" }

export default async function NewTripPage() {
  const user = await requireRole(...RECORDING_ROLES)
  const options = await loadTripFormOptions()
  const siteBound = isSiteBound(user.role)
  const [own] = siteBound && user.siteId ? await db.select({ name: site.name }).from(site).where(eq(site.id, user.siteId)) : []

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href="/trips" className="text-footnote text-link hover:underline">
          ← Truck trips
        </Link>
        <h1 className="text-title-1">Record truck trip</h1>
        <p className="text-callout text-muted-foreground">One trip per truck arrival.</p>
      </div>
      {siteBound && !user.siteId ? (
        <p className="rounded-md border border-warning/40 bg-warning-bg p-4 text-callout">
          Your account has no site yet, so you can&apos;t record trips. Ask the administrator to set your site.
        </p>
      ) : (
        <TripForm
          mode="create"
          defaults={{}}
          options={options}
          fixedSiteName={siteBound ? (own?.name ?? "Your site") : null}
          needsReason={false}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
