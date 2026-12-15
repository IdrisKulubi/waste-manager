"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { isActivePath, type NavItem, type NavSection } from "@/lib/nav"
import { NavIcon } from "./nav-icon"

/** Desktop (≥ 1024 px) left sidebar, grouped by section (DESIGN §7.1). */
export function AppSidebar({
  sections,
  account,
}: {
  sections: { section: NavSection; items: NavItem[] }[]
  account: NavItem
}) {
  const pathname = usePathname()

  return (
    <aside
      aria-label="Main navigation"
      className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex"
    >
      <div className="flex h-14 items-center gap-2.5 px-5">
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-lg bg-primary text-[0.8125rem] font-bold text-primary-foreground"
        >
          WR
        </span>
        <div className="leading-tight">
          <p className="text-subhead font-semibold">Waste Records</p>
          <p className="text-caption text-muted-foreground">Taita Taveta County</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2">
        {sections.map(({ section, items }) => (
          <div key={section} className="mb-4">
            <p className="px-2 pb-1 text-caption font-medium tracking-wide text-muted-foreground uppercase">
              {section}
            </p>
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.key}>
                  <SidebarLink item={item} active={isActivePath(pathname, item.href)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <SidebarLink item={account} active={isActivePath(pathname, account.href)} />
      </div>
    </aside>
  )
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-10 items-center gap-3 rounded-lg px-2.5 text-callout transition-colors",
        "outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
      )}
    >
      <NavIcon name={item.icon} weight={active ? "fill" : "regular"} className="size-5 shrink-0" />
      {item.label}
    </Link>
  )
}
