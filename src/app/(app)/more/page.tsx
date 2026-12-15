import Link from "next/link"
import { CaretRightIcon } from "@phosphor-icons/react/ssr"
import { auth } from "@/auth"
import { NavIcon } from "@/components/app-shell/nav-icon"
import { ACCOUNT_ITEM, tabsForRole, toAppRole } from "@/lib/nav"

export const metadata = { title: "More – Waste Records" }

/** Mobile "More" tab: the role's places that did not fit in the tab bar, plus Account. */
export default async function MorePage() {
  const session = await auth()
  const { overflow } = tabsForRole(toAppRole(session?.user?.role))
  const items = [...overflow, ACCOUNT_ITEM]

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card text-card-foreground">
      {items.map((item) => (
        <li key={item.key}>
          <Link
            href={item.href}
            className="flex h-14 items-center gap-3 px-4 text-body outline-none hover:bg-accent/50 focus-visible:bg-accent/60"
          >
            <NavIcon name={item.icon} className="size-6 text-primary" />
            <span className="flex-1">{item.label}</span>
            <CaretRightIcon aria-hidden className="size-4 text-muted-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
