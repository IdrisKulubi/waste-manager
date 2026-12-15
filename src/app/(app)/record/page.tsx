import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"

export const metadata = { title: "Record – Waste Records" }

/** The clerk's "Record" hub (DESIGN §7.2). Entry forms arrive from P3 onward. */
export default async function RecordPage() {
  const user = await requireRole(...rolesForPath("/record")!)

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-title-2">Record</h2>
        <p className="text-callout text-muted-foreground">Hello {user.fullName.split(/\s+/)[0]}. Start a new entry here.</p>
      </section>
      <section className="rounded-xl border border-dashed bg-card p-5 text-card-foreground">
        <h3 className="text-title-3">Entry forms are coming</h3>
        <p className="mt-1 text-callout text-muted-foreground">
          Truck trips, MRF intake, member deliveries, sorting, sales and disposal will appear here as large
          buttons, one tap to start each entry.
        </p>
      </section>
    </div>
  )
}
