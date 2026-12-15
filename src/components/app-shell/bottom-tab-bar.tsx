"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { isActivePath, type NavItem } from "@/lib/nav"
import { NavIcon } from "./nav-icon"

/**
 * Mobile (< 1024 px) bottom tab bar, max 5 tabs (DESIGN §7.2).
 * Translucent material; content scrolls underneath. Respects the iPhone home indicator.
 */
export function BottomTabBar({ tabs }: { tabs: NavItem[] }) {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Main navigation"
      className="material-bar fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg">
        {tabs.map((tab) => {
          const active = isActivePath(pathname, tab.href)
          return (
            <li key={tab.key} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-0.5 text-caption font-medium outline-none",
                  "transition-colors focus-visible:bg-accent/60 active:bg-accent/40",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <NavIcon name={tab.icon} weight={active ? "fill" : "regular"} className="size-6" />
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
