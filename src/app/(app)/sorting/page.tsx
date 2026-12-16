import Link from "next/link"
import { Breakdown, EmptyList, FilterBar, FilterDate, FilterSelect, ListHeader, Pagination, ResultBar, Stat } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { addDecimal, ratio } from "@/lib/decimal"
import { formatDate, formatKg, formatPct } from "@/lib/format"
import { loadSitesByType } from "@/lib/intake/queries"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { parseSortingParams, sortingParamsToQuery } from "@/lib/sorting/definitions"
import { loadMaterialOptions, loadSortingPage } from "@/lib/sorting/queries"
import { cn } from "@/lib/utils"

export const metadata = { title: "Sorting – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

/** SRT-02: sorting batches with URL filters, totals (recovered, residual, recovery rate) and exports. */
export default async function SortingListPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/sorting")!)
  const p = parseSortingParams(await searchParams)
  const isAdmin = user.role === "sys_admin"
  if (!isAdmin) p.deleted = false
  const [data, sites, materials] = await Promise.all([loadSortingPage(user, p), loadSitesByType(), loadMaterialOptions()])

  const query = sortingParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values({ ...query, deleted: null }).some(Boolean)
  const newHref = RECORDING_ROLES.includes(user.role) ? "/sorting/new" : undefined
  const t = data.totals
  const rate = ratio(t.recoveredKg, addDecimal(t.recoveredKg, t.residualKg))
  const estShare = ratio(t.estimatedKg, t.recoveredKg)
  const exportQuery = toQueryString({ ...query, deleted: null })

  return (
    <div className="space-y-6">
      <ListHeader title="Sorting" description="What the MRF recovered by material, and what it rejected." newHref={newHref} newLabel="Record sorting" />

      <FilterBar clearHref="/sorting" filtered={filtered} showDeleted={isAdmin ? p.deleted : null}>
        <FilterDate label="From" name="from" value={p.from} />
        <FilterDate label="To" name="to" value={p.to} />
        {!isSiteBound(user.role) && <FilterSelect label="MRF" name="site" value={p.siteId} all="All MRFs" options={sites.mrfs} />}
        <FilterSelect label="Material" name="material" value={p.materialId} all="All materials" options={materials} />
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Batches" value={t.batches.toLocaleString("en-KE")} />
        <Stat label="Recovered" value={formatKg(t.recoveredKg)} sub={estShare === null ? undefined : `${formatPct(estShare)} estimated`} />
        <Stat label="Residual rejected" value={formatKg(t.residualKg)} />
        <Stat label="Recovery rate" value={rate === null ? "–" : formatPct(rate)} sub="recovered ÷ (recovered + residual)" />
      </div>

      <ResultBar
        matched={data.matched}
        noun={["batch", "batches"]}
        filtered={filtered}
        exportHref={t.batches > 0 ? `/api/export/sorting${exportQuery}` : null}
        linesExportHref={t.batches > 0 ? `/api/export/sorting${exportQuery}${exportQuery ? "&" : "?"}level=lines` : null}
      />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="sorting batches" newHref={newHref} newLabel="Record sorting" />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {data.rows.map((r) => (
              <li key={r.id}>
                <Link href={`/sorting/${r.id}`} className={cn("flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/50", r.isDeleted && "opacity-60")}>
                  <div className="min-w-0">
                    <p className="font-medium">{formatDate(r.sortDate)} · {r.lineCount} material{r.lineCount === 1 ? "" : "s"}</p>
                    <p className="truncate text-footnote text-muted-foreground">{r.siteName} · residual {formatKg(r.residualKg)}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium tabular-nums">{formatKg(r.recoveredKg)}</p>
                    <p className="text-footnote text-muted-foreground">{r.isDeleted ? "Deleted" : "recovered"}</p>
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
                  <th className="px-4 py-2.5 font-medium">MRF</th>
                  <th className="px-4 py-2.5 font-medium">Intake</th>
                  <th className="px-4 py-2.5 text-right font-medium">Materials</th>
                  <th className="px-4 py-2.5 text-right font-medium">Recovered</th>
                  <th className="px-4 py-2.5 text-right font-medium">Residual</th>
                  <th className="px-4 py-2.5 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((r) => {
                  const rr = ratio(r.recoveredKg, addDecimal(r.recoveredKg, r.residualKg))
                  return (
                    <tr key={r.id} className={cn("relative hover:bg-muted/50", r.isDeleted && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Link href={`/sorting/${r.id}`} className="after:absolute after:inset-0">{formatDate(r.sortDate)}</Link>
                        {r.isDeleted && <Badge variant="destructive" className="ml-2">Deleted</Badge>}
                      </td>
                      <td className="px-4 py-2.5">{r.siteName}</td>
                      <td className="px-4 py-2.5">{r.intakeLoadId ? `${formatDate(r.intakeDate)} · route ${r.intakeRoute}` : "–"}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{r.lineCount}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(r.recoveredKg)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(r.residualKg)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{rr === null ? "–" : formatPct(rr)}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-medium">
                <tr>
                  <td className="px-4 py-2.5" colSpan={4}>Total, all {t.batches.toLocaleString("en-KE")} matching batches</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(t.recoveredKg)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(t.residualKg)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{rate === null ? "–" : formatPct(rate)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <Pagination page={p.page} pages={pages} basePath="/sorting" query={query} />

      {data.byMaterial.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Breakdown title="By material" column="Material" countLabel="Lines" rows={data.byMaterial.map((r) => ({ key: r.id, label: r.label, count: r.count, kg: r.kg }))} />
        </div>
      )}
    </div>
  )
}
