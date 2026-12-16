import Link from "next/link"
import { Breakdown, EmptyList, FilterBar, FilterDate, FilterSelect, ListHeader, Pagination, ResultBar, WeightTotals } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatKg } from "@/lib/format"
import { INTAKE_ROUTE_LABELS, INTAKE_ROUTES, INTAKE_SOURCE_LABELS, INTAKE_SOURCES, intakeParamsToQuery, parseIntakeParams } from "@/lib/intake/definitions"
import { loadIntakePage, loadSitesByType } from "@/lib/intake/queries"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"
import { cn } from "@/lib/utils"

export const metadata = { title: "MRF intake – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

/** INT-03: intake list with URL filters, totals over all matches, and export. */
export default async function IntakeListPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/intake")!)
  const p = parseIntakeParams(await searchParams)
  const isAdmin = user.role === "sys_admin"
  if (!isAdmin) p.deleted = false
  const [data, sites] = await Promise.all([loadIntakePage(user, p), loadSitesByType()])

  const query = intakeParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values({ ...query, deleted: null }).some(Boolean)
  const canRecord = RECORDING_ROLES.includes(user.role)
  const newHref = canRecord ? "/intake/new" : undefined
  const describe = (r: (typeof data.rows)[number]) =>
    r.truckTripId ? `Trip ${formatRegistration(r.tripRegistration ?? "")}` : r.originName ? `From ${r.originName}` : INTAKE_SOURCE_LABELS[r.sourceType]

  return (
    <div className="space-y-6">
      <ListHeader title="MRF intake" description="Every load received at the MRF, by route." newHref={newHref} newLabel="Record intake" />

      <FilterBar clearHref="/intake" filtered={filtered} showDeleted={isAdmin ? p.deleted : null}>
        <FilterDate label="From" name="from" value={p.from} />
        <FilterDate label="To" name="to" value={p.to} />
        {!isSiteBound(user.role) && <FilterSelect label="MRF" name="site" value={p.siteId} all="All MRFs" options={sites.mrfs} />}
        <FilterSelect label="Route" name="route" value={p.route} all="Both routes" options={INTAKE_ROUTES.map((r) => ({ value: r, label: `Route ${r}` }))} />
        <FilterSelect label="Came on" name="source" value={p.sourceType} all="All sources" options={INTAKE_SOURCES.map((s) => ({ value: s, label: INTAKE_SOURCE_LABELS[s] }))} />
        <FilterSelect label="From dumpsite" name="origin" value={p.originSiteId} all="Any" options={sites.dumpsites} />
      </FilterBar>

      <WeightTotals countLabel="Loads" totals={data.totals} />

      <ResultBar
        matched={data.matched}
        noun={["load", "loads"]}
        filtered={filtered}
        exportHref={data.totals.count > 0 ? `/api/export/intake${toQueryString({ ...query, deleted: null })}` : null}
      />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="intake loads" newHref={newHref} newLabel="Record an intake" />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {data.rows.map((r) => (
              <li key={r.id}>
                <Link href={`/intake/${r.id}`} className={cn("flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/50", r.isDeleted && "opacity-60")}>
                  <div className="min-w-0">
                    <p className="font-medium">Route {r.route} · {describe(r)}</p>
                    <p className="truncate text-footnote text-muted-foreground">
                      {formatDate(r.intakeDate)} {r.intakeTime.slice(0, 5)} · {r.siteName}
                    </p>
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
                  <th className="px-4 py-2.5 font-medium">Route</th>
                  <th className="px-4 py-2.5 font-medium">Came on</th>
                  <th className="px-4 py-2.5 font-medium">Trip or origin</th>
                  <th className="px-4 py-2.5 font-medium">MRF</th>
                  <th className="px-4 py-2.5 text-right font-medium">Weight</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((r) => (
                  <tr key={r.id} className={cn("relative hover:bg-muted/50", r.isDeleted && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Link href={`/intake/${r.id}`} className="after:absolute after:inset-0">
                        {formatDate(r.intakeDate)} <span className="text-muted-foreground">{r.intakeTime.slice(0, 5)}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">{r.route}</td>
                    <td className="px-4 py-2.5">{INTAKE_SOURCE_LABELS[r.sourceType]}</td>
                    <td className="px-4 py-2.5">{r.truckTripId ? `${formatRegistration(r.tripRegistration ?? "")} · ${formatDate(r.tripDate)}` : (r.originName ?? "–")}</td>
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
                  <td className="px-4 py-2.5" colSpan={5}>Total, all {data.totals.count.toLocaleString("en-KE")} matching loads</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(data.totals.kg)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <Pagination page={p.page} pages={pages} basePath="/intake" query={query} />

      {data.totals.count > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Breakdown title="By route" column="Route" countLabel="Loads" rows={data.byRoute.map((r) => ({ key: r.route, label: INTAKE_ROUTE_LABELS[r.route], count: r.count, kg: r.kg }))} />
        </div>
      )}
    </div>
  )
}
