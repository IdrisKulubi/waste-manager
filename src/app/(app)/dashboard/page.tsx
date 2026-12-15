import { auth } from "@/auth"
import { ROLE_LABELS, toAppRole } from "@/lib/nav"
import { formatDate } from "@/lib/format"
import { todayNairobi } from "@/lib/time"

export const metadata = { title: "Dashboard – Waste Records" }

/** Placeholder until P10 builds the real dashboard (KPI tiles, charts). */
export default async function DashboardPage() {
  const session = await auth()
  const role = toAppRole(session?.user?.role)

  return (
    <div className="space-y-6">
      <section>
        <p className="text-footnote text-muted-foreground">{formatDate(todayNairobi())}</p>
        <h2 className="text-title-2">Welcome{session?.user?.firstName ? `, ${session.user.firstName}` : ""}</h2>
        <p className="text-callout text-muted-foreground">Signed in as {ROLE_LABELS[role]}.</p>
      </section>

      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <h3 className="text-title-3">Nothing to show yet</h3>
        <p className="mt-1 text-callout text-muted-foreground">
          Waste figures, collection and recovery indicators will appear here once records are being
          entered.
        </p>
      </section>
    </div>
  )
}
