import Link from "next/link"
import { CaretRightIcon, FunnelIcon, PackageIcon, ReceiptIcon, ScalesIcon, TrashIcon, TruckIcon } from "@phosphor-icons/react/dist/ssr"
import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"

export const metadata = { title: "Record – Waste Records" }

/** The clerk's "Record" hub (DESIGN §7.2): one large button per entry form. */
const ENTRIES = [
  { href: "/trips/new", label: "Truck trip", hint: "A truck arriving with a load", icon: TruckIcon },
  { href: "/intake/new", label: "MRF intake", hint: "A load received at the MRF, route A or B", icon: ScalesIcon },
  { href: "/deliveries/new", label: "Member delivery", hint: "What a cooperative member brought, by material", icon: PackageIcon },
  { href: "/sorting/new", label: "Sorting", hint: "Materials recovered and residual rejected", icon: FunnelIcon },
  { href: "/sales/new", label: "Sale", hint: "Materials sold to a buyer", icon: ReceiptIcon },
  { href: "/disposal/new", label: "Disposal", hint: "Residual waste taken to a dumpsite", icon: TrashIcon },
] as const

export default async function RecordPage() {
  const user = await requireRole(...rolesForPath("/record")!)

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section className="space-y-1">
        <h1 className="text-title-1">Record</h1>
        <p className="text-callout text-muted-foreground">Hello {user.fullName.split(/\s+/)[0]}. What are you recording?</p>
      </section>
      <ul className="space-y-3">
        {ENTRIES.map(({ href, label, hint, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-border-strong hover:bg-muted/40">
              <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted">
                <Icon className="size-6" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-title-3">{label}</span>
                <span className="block text-footnote text-muted-foreground">{hint}</span>
              </span>
              <CaretRightIcon className="size-5 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
