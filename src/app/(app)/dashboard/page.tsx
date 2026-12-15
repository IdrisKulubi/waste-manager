import { rolesForPath, ROLE_LABELS } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate } from "@/lib/format"
import { todayNairobi } from "@/lib/time"

export const metadata = { title: "Dashboard – Waste Records" }

/** Placeholder until the real dashboard (KPI tiles, charts) is built. */
export default async function DashboardPage() {
  const user = await requireRole(...rolesForPath("/dashboard")!)
  const firstName = user.fullName.split(/\s+/)[0]

  return (
    <div className="space-y-6">
      <section>
        <p className="text-footnote text-muted-foreground">{formatDate(todayNairobi())}</p>
        <h2 className="text-title-2">Welcome, {firstName}</h2>
        <p className="text-callout text-muted-foreground">Signed in as {ROLE_LABELS[user.role]}.</p>
      </section>

      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <h3 className="text-title-3">Nothing to show yet</h3>
        <p className="mt-1 text-callout text-muted-foreground">
          Waste figures, collection and recovery indicators will appear here once records are being entered.
        </p>
      </section>
    </div>
  )
}
