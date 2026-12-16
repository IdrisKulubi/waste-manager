import Link from "next/link"
import { DownloadSimpleIcon, PlusIcon } from "@phosphor-icons/react/dist/ssr"
import { buttonVariants } from "@/components/ui/button"
import { ratio } from "@/lib/decimal"
import { formatKg, formatPct } from "@/lib/format"
import { toQueryString } from "@/lib/records/list-params"
import { cn } from "@/lib/utils"

/** Shared pieces of every record list page (P3 framework): header, filters, totals, export, paging. */

export const filterControl =
  "h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-body outline-none hover:border-border-strong focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 sm:h-10 sm:text-callout"

export function ListHeader({ title, description, newHref, newLabel }: { title: string; description: string; newHref?: string; newLabel: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-1">
        <h1 className="text-title-1">{title}</h1>
        <p className="text-callout text-muted-foreground">{description}</p>
      </div>
      {newHref && (
        <Link href={newHref} className={cn(buttonVariants(), "h-11 gap-2 sm:h-10")}>
          <PlusIcon className="size-4" aria-hidden="true" />
          {newLabel}
        </Link>
      )}
    </div>
  )
}

export function FilterSelect({ label, name, value, all, options }: { label: string; name: string; value: string | null; all: string; options: readonly { value: string; label: string }[] }) {
  return (
    <label className="space-y-1">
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

export function FilterDate({ label, name, value }: { label: string; name: string; value: string | null }) {
  return (
    <label className="space-y-1">
      <span className="text-footnote text-muted-foreground">{label}</span>
      <input type="date" name={name} defaultValue={value ?? ""} className={filterControl} />
    </label>
  )
}

/** The filter form: GET, so filters live in the URL. Children are the fields. */
export function FilterBar({ children, clearHref, filtered, showDeleted }: { children: React.ReactNode; clearHref: string; filtered: boolean; showDeleted?: boolean | null }) {
  return (
    <form method="get" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
      {children}
      <div className="flex items-end gap-2">
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-11 flex-1 sm:h-10")}>
          Filter
        </button>
        {filtered && (
          <Link href={clearHref} className={cn(buttonVariants({ variant: "ghost" }), "h-11 sm:h-10")}>
            Clear
          </Link>
        )}
      </div>
      {showDeleted !== null && showDeleted !== undefined && (
        <label className="col-span-full flex items-center gap-2 text-footnote text-muted-foreground">
          <input type="checkbox" name="deleted" value="1" defaultChecked={showDeleted} className="size-4" />
          Show deleted records too
        </label>
      )}
    </form>
  )
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-footnote text-muted-foreground">{label}</p>
      <p className="mt-1 text-title-2 tabular-nums">{value}</p>
      {sub && <p className="text-footnote text-muted-foreground">{sub}</p>}
    </div>
  )
}

/** Count, total, weighed and estimated kg (RPT-03 share of estimates). Deleted rows never count. */
export function WeightTotals({ countLabel, totals }: { countLabel: string; totals: { count: number; kg: string; weighedKg: string; estimatedKg: string } }) {
  const share = ratio(totals.estimatedKg, totals.kg)
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label={countLabel} value={totals.count.toLocaleString("en-KE")} />
      <Stat label="Total weight" value={formatKg(totals.kg)} />
      <Stat label="Weighed" value={formatKg(totals.weighedKg)} />
      <Stat label="Estimated" value={formatKg(totals.estimatedKg)} sub={share === null ? undefined : `${formatPct(share)} of the total`} />
    </div>
  )
}

export function ResultBar({
  matched,
  noun,
  filtered,
  exportHref,
  linesExportHref,
}: {
  matched: number
  noun: [string, string]
  filtered: boolean
  exportHref: string | null
  /** Records with material lines: one row per line, for analysis. */
  linesExportHref?: string | null
}) {
  const withFormat = (href: string, f: string) => `${href}${href.includes("?") ? "&" : "?"}format=${f}`
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-callout text-muted-foreground">
        {matched === 0 ? `No ${noun[1]}` : `${matched.toLocaleString("en-KE")} ${matched === 1 ? noun[0] : noun[1]}`}
        {filtered ? " match the filters" : ""}
      </p>
      {exportHref && (
        <div className="flex flex-wrap items-center gap-2">
          {linesExportHref && <span className="text-footnote text-muted-foreground">{noun[1][0]!.toUpperCase() + noun[1].slice(1)}:</span>}
          {(["xlsx", "csv"] as const).map((f) => (
            <a key={f} href={withFormat(exportHref, f)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
              <DownloadSimpleIcon className="size-4" aria-hidden="true" />
              {f === "xlsx" ? "Excel" : "CSV"}
            </a>
          ))}
          {linesExportHref && (
            <>
              <span className="ml-2 text-footnote text-muted-foreground">Lines:</span>
              {(["xlsx", "csv"] as const).map((f) => (
                <a key={f} href={withFormat(linesExportHref, f)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
                  <DownloadSimpleIcon className="size-4" aria-hidden="true" />
                  {f === "xlsx" ? "Excel" : "CSV"}
                </a>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}

export function EmptyList({ filtered, noun, newHref, newLabel }: { filtered: boolean; noun: string; newHref?: string; newLabel: string }) {
  return (
    <div className="rounded-xl border border-dashed p-10 text-center">
      <p className="text-callout text-muted-foreground">
        {filtered ? `No ${noun} match these filters.` : `No ${noun} yet.`}{" "}
        {newHref && (
          <Link href={newHref} className="font-medium text-link hover:underline">
            {newLabel}
          </Link>
        )}
      </p>
    </div>
  )
}

export function Pagination({ page, pages, basePath, query }: { page: number; pages: number; basePath: string; query: Record<string, string | number | boolean | null> }) {
  if (pages <= 1) return null
  return (
    <nav className="flex items-center justify-between gap-3" aria-label="Pages">
      <PageLink disabled={page <= 1} href={`${basePath}${toQueryString({ ...query, page: page - 1 })}`}>
        Previous
      </PageLink>
      <span className="text-footnote text-muted-foreground">
        Page {page} of {pages}
      </span>
      <PageLink disabled={page >= pages} href={`${basePath}${toQueryString({ ...query, page: page + 1 })}`}>
        Next
      </PageLink>
    </nav>
  )
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: React.ReactNode }) {
  return disabled ? (
    <span className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}>{children}</span>
  ) : (
    <Link href={href} className={buttonVariants({ variant: "outline", size: "sm" })}>
      {children}
    </Link>
  )
}

export function Breakdown({ title, column, note, rows, countLabel = "Count" }: { title: string; column: string; note?: string; countLabel?: string; rows: { key: string; label: string; count: number; kg: string }[] }) {
  return (
    <section className="rounded-xl border bg-card">
      <header className="flex items-baseline justify-between border-b px-4 py-3">
        <h2 className="text-title-3">{title}</h2>
        {note && <span className="text-footnote text-muted-foreground">{note}</span>}
      </header>
      <table className="w-full text-callout">
        <thead className="text-left text-footnote text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">{column}</th>
            <th className="px-4 py-2 text-right font-medium">{countLabel}</th>
            <th className="px-4 py-2 text-right font-medium">Weight</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="px-4 py-2">{r.label}</td>
              <td className="px-4 py-2 text-right tabular-nums">{r.count}</td>
              <td className="px-4 py-2 text-right tabular-nums">{formatKg(r.kg)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** A detail page's label/value list. */
export function DetailList({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y rounded-xl border bg-card">
      {rows.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 px-4 py-3 text-callout">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}
