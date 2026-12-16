import Link from "next/link"
import { CaretRightIcon, DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr"
import { filterControl } from "@/components/records/list-parts"
import { buttonVariants } from "@/components/ui/button"
import { estimatedNote, PERIOD_LABELS, PERIOD_PRESETS, type DashboardFilters } from "@/lib/indicators/definitions"
import { formatDate } from "@/lib/format"
import { canAccessPath, type AppRole } from "@/lib/auth/roles"
import { cn } from "@/lib/utils"

/** Shared pieces of the County and cooperative dashboards (requirements §9, DESIGN.md §10). */

export type IndicatorColor = "received" | "recovered" | "sold" | "disposed" | "payments" | "neutral"

const DOT: Record<IndicatorColor, string> = {
  received: "bg-indicator-received",
  recovered: "bg-indicator-recovered",
  sold: "bg-indicator-sold",
  disposed: "bg-indicator-disposed",
  payments: "bg-indicator-payments",
  neutral: "bg-muted-foreground",
}

export function DashboardHeader({ title, description, tabs }: { title: string; description: string; tabs?: { href: string; label: string; current: boolean }[] }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <h1 className="text-title-1">{title}</h1>
        <p className="text-callout text-muted-foreground">{description}</p>
      </div>
      {tabs && tabs.length > 1 && (
        <nav aria-label="Dashboards" className="inline-flex rounded-lg border bg-card p-1">
          {tabs.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={t.current ? "page" : undefined}
              className={cn("rounded-md px-3 py-1.5 text-callout", t.current ? "bg-muted font-medium" : "text-muted-foreground hover:text-foreground")}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}

type Option = { value: string; label: string }

/** GET form: filters live in the URL, so a dashboard view can be bookmarked or shared. */
export function DashboardFilterBar({
  filters,
  clearHref,
  subCounties,
  sites,
  materials,
  fixedSite,
}: {
  filters: DashboardFilters
  clearHref: string
  subCounties?: Option[]
  sites?: Option[]
  materials: Option[]
  /** Site-bound users: their site, shown instead of the site filter. */
  fixedSite?: string | null
}) {
  const filtered = filters.preset !== "this_month" || filters.subCountyId || filters.siteId || filters.materialId
  return (
    <form method="get" className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-4 lg:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))]">
      <label className="col-span-2 space-y-1 lg:col-span-1">
        <span className="text-footnote text-muted-foreground">Period</span>
        <select name="period" defaultValue={filters.preset} className={filterControl}>
          {PERIOD_PRESETS.map((p) => (
            <option key={p} value={p}>
              {PERIOD_LABELS[p]}
            </option>
          ))}
        </select>
      </label>
      <label className="min-w-0 space-y-1">
        <span className="text-footnote text-muted-foreground">From (custom)</span>
        <input type="date" name="from" defaultValue={filters.preset === "custom" ? filters.from : ""} className={filterControl} />
      </label>
      <label className="min-w-0 space-y-1">
        <span className="text-footnote text-muted-foreground">To (custom)</span>
        <input type="date" name="to" defaultValue={filters.preset === "custom" ? filters.to : ""} className={filterControl} />
      </label>
      {subCounties && <Select label="Sub-county" name="subcounty" value={filters.subCountyId} all="All sub-counties" options={subCounties} />}
      {fixedSite ? (
        <div className="min-w-0 space-y-1">
          <span className="text-footnote text-muted-foreground">Site</span>
          <p className="flex h-11 items-center text-callout sm:h-10">{fixedSite}</p>
        </div>
      ) : (
        sites && <Select label="Site" name="site" value={filters.siteId} all="All sites" options={sites} />
      )}
      <Select label="Material" name="material" value={filters.materialId} all="All materials" options={materials} wide={Boolean(subCounties) || Boolean(fixedSite)} />
      <div className="col-span-2 flex items-end gap-2 lg:col-span-1">
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-11 flex-1 sm:h-10")}>
          Show
        </button>
        {filtered && (
          <Link href={clearHref} className={cn(buttonVariants({ variant: "ghost" }), "h-11 sm:h-10")}>
            Clear
          </Link>
        )}
      </div>
    </form>
  )
}

function Select({ label, name, value, all, options, wide }: { label: string; name: string; value: string | null; all: string; options: Option[]; wide?: boolean }) {
  return (
    <label className={cn("min-w-0 space-y-1", wide && "col-span-2 lg:col-span-1")}>
      <span className="text-footnote text-muted-foreground">{label}</span>
      <select name={name} defaultValue={value ?? ""} className={filterControl}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

/** "Data from 01/10/2026 to 31/10/2026" */
export function periodText(f: { from: string; to: string }) {
  return `Data from ${formatDate(f.from)} to ${formatDate(f.to)}`
}

/** KPI tile (DESIGN.md §10.2). Tappable when `href` is set (DSH-04 drill-down to the records). */
export function KpiTile({
  label,
  value,
  color,
  sub,
  estimated,
  href,
  title,
}: {
  label: string
  value: string
  color: IndicatorColor
  sub?: string | null
  /** Estimated share of the weights behind this figure. */
  estimated?: number | null
  href?: string | null
  /** Tooltip, e.g. why a figure shows "–". */
  title?: string
}) {
  const note = estimated === undefined ? null : estimatedNote(estimated)
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-footnote text-muted-foreground">{label}</p>
        <span className="flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", DOT[color])} aria-hidden="true" />
          {href && <CaretRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />}
        </span>
      </div>
      <p className="mt-1 text-title-2 tabular-nums" title={title}>
        {value}
      </p>
      {sub && <p className="text-footnote text-muted-foreground">{sub}</p>}
      {note && <p className={cn("text-footnote", note === "all weighed" ? "text-muted-foreground" : "text-warning")}>{note}</p>}
    </>
  )
  const cls = "block rounded-xl border bg-card p-4"
  return href ? (
    <Link href={href} className={cn(cls, "hover:bg-muted/50")} aria-label={`${label}: ${value}. View the records`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}

/** A chart or table panel with the §9.3 footnote. */
export function Panel({ title, note, action, children, className }: { title: string; note?: string | null; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card", className)}>
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="text-title-3">{title}</h2>
        {action}
      </header>
      <div className="p-4">{children}</div>
      {note && <p className="border-t px-4 py-2.5 text-footnote text-muted-foreground">{note}</p>}
    </section>
  )
}

/** "Data from … to … · 14% estimated" */
export function chartNote(range: { from: string; to: string }, estimated?: number | null, extra?: string) {
  const parts = [periodText(range)]
  const e = estimated === undefined ? null : estimatedNote(estimated)
  if (e) parts.push(e)
  if (extra) parts.push(extra)
  return parts.join(" · ")
}

export function ExportLinks({ href }: { href: string }) {
  const sep = href.includes("?") ? "&" : "?"
  return (
    <div className="flex gap-1">
      <a href={`${href}${sep}format=xlsx`} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}>
        <DownloadSimpleIcon className="size-4" aria-hidden="true" />
        Excel
      </a>
      <a href={`${href}${sep}format=csv`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
        CSV
      </a>
    </div>
  )
}

export function EmptyPanel({ children = "No records for these filters." }: { children?: React.ReactNode }) {
  return <p className="flex h-40 items-center justify-center text-center text-callout text-muted-foreground">{children}</p>
}

/** Tabs for roles that may open both dashboards. */
export function dashboardTabs(role: AppRole, current: "county" | "coop", query: string) {
  const tabs = [
    { href: `/dashboard${query}`, label: "County", current: current === "county", path: "/dashboard" },
    { href: `/dashboard/cooperative${query}`, label: "Cooperative", current: current === "coop", path: "/dashboard/cooperative" },
  ]
  return tabs.filter((t) => canAccessPath(role, t.path) && !(t.path === "/dashboard" && role === "coop_admin"))
}
