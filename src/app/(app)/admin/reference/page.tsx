import Link from "next/link"
import { CaretRightIcon } from "@phosphor-icons/react/ssr"
import { requireRole } from "@/lib/auth/session"
import { REFERENCE_DEFINITIONS, REFERENCE_SLUGS } from "@/lib/reference/definitions"
import { loadReferenceCounts } from "@/lib/reference/queries"

export const metadata = { title: "Reference lists – Waste Records" }

export default async function ReferenceOverviewPage() {
  await requireRole("sys_admin")
  const counts = await loadReferenceCounts()

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-callout text-muted-foreground">
        The lists every form picks from. Add and edit items here; deactivate an item to stop it being picked for new
        records. Items marked SAMPLE are only there to try the forms: rename or deactivate them.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REFERENCE_SLUGS.map((slug) => {
          const def = REFERENCE_DEFINITIONS[slug]
          const c = counts[slug]
          return (
            <li key={slug}>
              <Link
                href={`/admin/reference/${slug}`}
                className="group flex h-full flex-col gap-2 rounded-xl border bg-card p-5 outline-none hover:border-border-strong focus-visible:ring-3 focus-visible:ring-ring/30"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-title-3">{def.title}</span>
                  <CaretRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
                <span className="text-display tabular-nums">{c.active}</span>
                <span className="text-footnote text-muted-foreground">
                  active{c.total > c.active ? ` · ${c.total - c.active} deactivated` : ""}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
