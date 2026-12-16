"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { REFERENCE_DEFINITIONS, REFERENCE_SLUGS } from "@/lib/reference/definitions"
import { cn } from "@/lib/utils"

/** Underlined tabs across the six lists (Geist style); scrolls sideways on phones. */
export function ReferenceTabs() {
  const pathname = usePathname()
  const tabs = [{ href: "/admin/reference", label: "Overview" }].concat(
    REFERENCE_SLUGS.map((slug) => ({ href: `/admin/reference/${slug}`, label: REFERENCE_DEFINITIONS[slug].title }))
  )
  return (
    <nav aria-label="Reference lists" className="-mx-4 overflow-x-auto border-b px-4 lg:mx-0 lg:px-0">
      <ul className="flex min-w-max gap-1">
        {tabs.map((t) => {
          const active = pathname === t.href
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-10 items-center rounded-md px-3 text-callout outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30",
                  active
                    ? "font-medium text-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-foreground"
                    : "text-muted-foreground"
                )}
              >
                {t.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
