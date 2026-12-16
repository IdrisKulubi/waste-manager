import Link from "next/link"
import { Breakdown, EmptyList, FilterBar, FilterDate, FilterSelect, ListHeader, Pagination, ResultBar, WeightTotals } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { DISPOSAL_SOURCE_LABELS, DISPOSAL_SOURCES, disposalParamsToQuery, parseDisposalParams } from "@/lib/disposal/definitions"
import { loadDisposalPage } from "@/lib/disposal/queries"
import { formatDate, formatKg } from "@/lib/format"
import { loadSitesByType } from "@/lib/intake/queries"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { cn } from "@/lib/utils"

export const metadata = { title: "Disposal – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

/** DSP-02: disposal list with URL filters, totals over all matches, and export. */
export default async function DisposalListPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/disposal")!)
  const p = parseDisposalParams(await searchParams)
  const isAdmin = user.role === "sys_admin"
  if (!isAdmin) p.deleted = false
  const [data, sites] = await Promise.all([loadDisposalPage(user, p), loadSitesByType()])

  const query = disposalParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values({ ...query, deleted: null }).some(Boolean)
  const newHref = RECORDING_ROLES.includes(user.role) ? "/disposal/new" : undefined

  return (
    <div className="space-y-6">
      <ListHeader title="Disposal" description="Residual waste taken to the dumpsites." newHref={newHref} newLabel="Record disposal" />

      <FilterBar clearHref="/disposal" filtered={filtered} showDeleted={isAdmin ? p.deleted : null}>
        <FilterDate label="From" name="from" value={p.from} />
        <FilterDate label="To" name="to" value={p.to} />
        <FilterSelect label="Dumpsite" name="dumpsite" value={p.disposalSiteId} all="All dumpsites" options={sites.dumpsites} />
        <FilterSelect label="What" name="source" value={p.source} all="Everything" options={DISPOSAL_SOURCES.map((s) => ({ value: s, label: DISPOSAL_SOURCE_LABELS[s] }))} />
        {!isSiteBound(user.role) && <FilterSelect label="From site" name="site" value={p.siteId} all="All sites" options={sites.all} />}
      </FilterBar>

      <WeightTotals countLabel="Disposals" totals={data.totals} />

      <ResultBar
        matched={data.matched}
        noun={["disposal", "disposals"]}
        filtered={filtered}
        exportHref={data.totals.count > 0 ? `/api/export/disposal${toQueryString({ ...query, deleted: null })}` : null}
      />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="disposals" newHref={newHref} newLabel="Record a disposal" />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {data.rows.map((r) => (
              <li key={r.id}>
                <Link href={`/disposal/${r.id}`} className={cn("flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/50", r.isDeleted && "opacity-60")}>
                  <div className="min-w-0">
                    <p className="font-medium">{r.disposalSiteName} · {DISPOSAL_SOURCE_LABELS[r.source]}</p>
                    <p className="truncate text-footnote text-muted-foreground">{formatDate(r.disposalDate)} · from {r.siteName}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium tabular-nums">{formatKg(r.weightKg)}</p>
                    <p className="text-footnote text-muted-foreground">{r.isDeleted ? "Deleted" : r.weightMethod === "estimated" ? "Estimated" : "Weighed"}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-callout">
              <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Dumpsite</th>
                  <th className="px-4 py-2.5 font-medium">What</th>
                  <th className="px-4 py-2.5 font-medium">From site</th>
                  <th className="px-4 py-2.5 text-right font-medium">Weight</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((r) => (
                  <tr key={r.id} className={cn("relative hover:bg-muted/50", r.isDeleted && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Link href={`/disposal/${r.id}`} className="after:absolute after:inset-0">{formatDate(r.disposalDate)}</Link>
                    </td>
                    <td className="px-4 py-2.5">{r.disposalSiteName}</td>
                    <td className="px-4 py-2.5">{DISPOSAL_SOURCE_LABELS[r.source]}</td>
                    <td className="px-4 py-2.5">{r.siteName}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(r.weightKg)}</td>
                    <td className="px-4 py-2.5">
                      {r.isDeleted ? <Badge variant="destructive">Deleted</Badge> : r.weightMethod === "estimated" ? <Badge variant="outline">Estimated</Badge> : <span className="text-muted-foreground">Weighed</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-medium">
                <tr>
                  <td className="px-4 py-2.5" colSpan={4}>Total, all {data.totals.count.toLocaleString("en-KE")} matching disposals</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(data.totals.kg)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <Pagination page={p.page} pages={pages} basePath="/disposal" query={query} />

      {data.totals.count > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Breakdown title="By dumpsite" column="Dumpsite" countLabel="Disposals" rows={data.byDumpsite.map((r) => ({ key: r.label, label: r.label, count: r.count, kg: r.kg }))} />
        </div>
      )}
    </div>
  )
}
