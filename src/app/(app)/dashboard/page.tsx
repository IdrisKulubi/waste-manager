import { redirect } from "next/navigation"
import { CategoryBars, GroupedBars, TrendChart } from "@/components/dashboard/charts"
import { chartNote, DashboardFilterBar, DashboardHeader, dashboardTabs, EmptyPanel, ExportLinks, KpiTile, Panel } from "@/components/dashboard/dashboard-parts"
import { canAccessPath, isSiteBound, rolesForPath, type AppRole } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { addDecimal } from "@/lib/decimal"
import { formatKes, formatKg, formatPct, formatTonnes } from "@/lib/format"
import {
  addWeights,
  dashboardQueryString,
  estimatedShare,
  GROUP_COLORS,
  monthLabel,
  parseDashboardParams,
  tonnesForChart,
  type DashboardFilters,
} from "@/lib/indicators/definitions"
import { computeIndicators, countyTrend, loadDashboardOptions, monthlySiteSummary, recoveredByMaterial, truckBreakdowns } from "@/lib/indicators/queries"
import { toQueryString } from "@/lib/records/list-params"

export const metadata = { title: "Dashboard – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

const NOT_BY_MATERIAL = "All materials: not recorded by material"
const NO_RATE = "Not shown for one material: intake and disposal are not recorded by material"

/** DSH-04: a tile opens the matching records, when the role may see that list. */
function drill(role: AppRole, path: string, f: DashboardFilters, extra: { material?: boolean; site?: boolean } = {}) {
  if (!canAccessPath(role, path) || role === "viewer") return null
  return `${path}${toQueryString({ from: f.from, to: f.to, site: extra.site === false ? null : f.siteId, material: extra.material ? f.materialId : null })}`
}

/** DSH-01 County dashboard (requirements §9.1); DSH-03 for the MRF supervisor (their site only). */
export default async function CountyDashboardPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/dashboard")!)
  if (user.role === "coop_admin") redirect("/dashboard/cooperative")

  const f = parseDashboardParams(await searchParams)
  const siteBound = isSiteBound(user.role)
  if (siteBound) f.siteId = user.siteId
  const scope = { role: user.role, siteId: user.siteId }

  const [ind, materials, trucks, summary, trend, options] = await Promise.all([
    computeIndicators(scope, f),
    recoveredByMaterial(scope, f),
    truckBreakdowns(scope, f),
    monthlySiteSummary(scope, f),
    countyTrend(scope, f),
    loadDashboardOptions(),
  ])

  const query = dashboardQueryString(f)
  const mat = ind.materialFiltered
  const share = (w: { kg: string; estimatedKg: string }) => estimatedShare(w)

  // Tonnes by site, over the period (from the month-by-site summary).
  const bySite = new Map<string, { label: string; received: string; recovered: string; disposed: string; kg: string; estimatedKg: string }>()
  for (const r of summary) {
    const s = bySite.get(r.siteId) ?? { label: r.siteName, received: "0", recovered: "0", disposed: "0", kg: "0", estimatedKg: "0" }
    s.received = addDecimal(s.received, r.receivedKg)
    s.recovered = addDecimal(s.recovered, r.recoveredKg)
    s.disposed = addDecimal(s.disposed, r.disposedKg)
    s.kg = addDecimal(s.kg, r.weightKg)
    s.estimatedKg = addDecimal(s.estimatedKg, r.estimatedKg)
    bySite.set(r.siteId, s)
  }
  const siteRows = [...bySite.values()].sort((a, b) => a.label.localeCompare(b.label))
  const fixedSite = siteBound ? (options.sites.find((s) => s.value === user.siteId)?.label ?? "Your site") : null

  return (
    <div className="space-y-6">
      <DashboardHeader
        title={siteBound ? "Site dashboard" : "County dashboard"}
        description="Waste received, recovered, sold and disposed. Deleted records never count."
        tabs={dashboardTabs(user.role, "county", query)}
      />

      <DashboardFilterBar
        filters={f}
        clearHref="/dashboard"
        subCounties={siteBound ? undefined : options.subCounties}
        sites={options.sites}
        materials={options.materials.map((m) => ({ value: m.value, label: `${m.label} (${m.code})` }))}
        fixedSite={fixedSite}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiTile label="Received at MRF" color="received" value={formatTonnes(ind.received.kg)} estimated={share(ind.received)} sub={mat ? NOT_BY_MATERIAL : null} href={drill(user.role, "/intake", f)} />
        <KpiTile label="Recovered" color="recovered" value={formatTonnes(ind.recovered.kg)} estimated={share(ind.recovered)} sub={`Residual ${formatTonnes(ind.residual.kg)}${mat ? " (all materials)" : ""}`} href={drill(user.role, "/sorting", f, { material: true })} />
        <KpiTile label="Sold" color="sold" value={formatTonnes(ind.sold.kg)} sub={formatKes(ind.sold.revenueKes, { whole: true })} href={drill(user.role, "/sales", f, { material: true })} />
        <KpiTile label="Disposed" color="disposed" value={formatTonnes(ind.disposed.kg)} estimated={share(ind.disposed)} sub={mat ? NOT_BY_MATERIAL : null} href={drill(user.role, "/disposal", f, { site: false })} />
        <KpiTile label="Recovery rate" color="recovered" value={formatPct(ind.recoveryRate)} sub="Recovered ÷ received" title={mat ? NO_RATE : ind.recoveryRate === null ? "No data for this period" : undefined} />
        <KpiTile label="Diversion from dumpsite" color="recovered" value={formatPct(ind.diversionRate)} sub="Recovered ÷ (recovered + disposed)" title={mat ? NO_RATE : ind.diversionRate === null ? "No data for this period" : undefined} />
        <KpiTile label="Estimated share" color="neutral" value={formatPct(ind.estimatedShare)} sub={mat ? "Of recovered kg" : "Of received, recovered and disposed kg"} />
        <KpiTile label="Truck deliveries" color="neutral" value={formatTonnes(ind.truck.kg)} estimated={share(ind.truck)} sub={`${ind.truck.trips.toLocaleString("en-KE")} trip${ind.truck.trips === 1 ? "" : "s"}${mat ? " · all materials" : ""}`} href={drill(user.role, "/trips", f)} />
      </div>

      {mat && <p className="text-footnote text-muted-foreground">With one material chosen, intake, disposal and truck figures stay for all materials, and the recovery and diversion rates are not shown.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Monthly trend" note={chartNote(trend.range, trend.estimatedShare, "last 12 months")} className="lg:col-span-2">
          <TrendChart
            label="Received, recovered and disposed per month, in tonnes"
            unit="t"
            data={trend.rows.map((r) => ({ label: monthLabel(r.month), received: tonnesForChart(r.received), recovered: tonnesForChart(r.recovered), disposed: tonnesForChart(r.disposed) }))}
            series={[
              { key: "received", label: "Received", color: "var(--indicator-received)" },
              { key: "recovered", label: "Recovered", color: "var(--indicator-recovered)" },
              { key: "disposed", label: "Disposed", color: "var(--indicator-disposed)" },
            ]}
          />
        </Panel>

        <Panel title="Recovered by material" note={chartNote(f, estimatedShare(addWeights(...materials)))}>
          {materials.length === 0 ? (
            <EmptyPanel />
          ) : (
            <CategoryBars
              label="Recovered tonnes by material"
              unit="t"
              seriesLabel="Recovered"
              data={materials.map((m) => ({ label: m.code, value: tonnesForChart(m.kg), color: GROUP_COLORS[m.group] ?? "var(--chart-6)" }))}
            />
          )}
        </Panel>

        <Panel title="Tonnes by site" note={chartNote(f, estimatedShare(addWeights(...siteRows)), "disposal counted at the dumpsite")}>
          {siteRows.length === 0 ? (
            <EmptyPanel />
          ) : (
            <GroupedBars
              label="Received, recovered and disposed tonnes by site"
              unit="t"
              data={siteRows.map((s) => ({ label: s.label, received: tonnesForChart(s.received), recovered: tonnesForChart(s.recovered), disposed: tonnesForChart(s.disposed) }))}
              series={[
                { key: "received", label: "Received", color: "var(--indicator-received)" },
                { key: "recovered", label: "Recovered", color: "var(--indicator-recovered)" },
                { key: "disposed", label: "Disposed", color: "var(--indicator-disposed)" },
              ]}
            />
          )}
        </Panel>

        <Panel title="Truck deliveries by origin sub-county" note={chartNote(f, share(ind.truck))} className="lg:col-span-2">
          {trucks.byOrigin.length === 0 ? (
            <EmptyPanel />
          ) : (
            <CategoryBars
              label="Truck tonnes by origin sub-county"
              unit="t"
              seriesLabel="Truck deliveries"
              data={trucks.byOrigin.map((r) => ({ label: r.label, value: tonnesForChart(r.kg), color: "var(--indicator-received)" }))}
            />
          )}
        </Panel>
      </div>

      <Panel
        title="Monthly summary by site"
        note={chartNote(f, estimatedShare(addWeights(...siteRows)), "disposal counted at the dumpsite")}
        action={summary.length > 0 ? <ExportLinks href={`/api/export/dashboard${query}`} /> : null}
      >
        {summary.length === 0 ? (
          <EmptyPanel />
        ) : (
          <>
            <ul className="-my-2 divide-y md:hidden">
              {summary.map((r) => (
                <li key={`${r.month}-${r.siteId}`} className="py-2">
                  <p className="font-medium">
                    {monthLabel(r.month)} · {r.siteName}
                  </p>
                  <dl className="mt-1 grid grid-cols-2 gap-x-4 text-footnote">
                    <SummaryItem label="Received" value={formatKg(r.receivedKg)} />
                    <SummaryItem label="Recovered" value={formatKg(r.recoveredKg)} />
                    <SummaryItem label="Residual" value={formatKg(r.residualKg)} />
                    <SummaryItem label="Sold" value={formatKg(r.soldKg)} />
                    <SummaryItem label="Revenue" value={formatKes(r.revenueKes, { whole: true })} />
                    <SummaryItem label="Disposed" value={formatKg(r.disposedKg)} />
                  </dl>
                </li>
              ))}
            </ul>
            <div className="-mx-4 -my-4 hidden overflow-x-auto md:block">
              <table className="w-full text-callout">
                <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Month</th>
                    <th className="px-4 py-2.5 font-medium">Site</th>
                    <th className="px-4 py-2.5 text-right font-medium">Received</th>
                    <th className="px-4 py-2.5 text-right font-medium">Recovered</th>
                    <th className="px-4 py-2.5 text-right font-medium">Residual</th>
                    <th className="px-4 py-2.5 text-right font-medium">Sold</th>
                    <th className="px-4 py-2.5 text-right font-medium">Revenue</th>
                    <th className="px-4 py-2.5 text-right font-medium">Disposed</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summary.map((r) => (
                    <tr key={`${r.month}-${r.siteId}`}>
                      <td className="px-4 py-2.5 whitespace-nowrap">{monthLabel(r.month)}</td>
                      <td className="px-4 py-2.5">{r.siteName}</td>
                      <Num>{formatKg(r.receivedKg)}</Num>
                      <Num>{formatKg(r.recoveredKg)}</Num>
                      <Num>{formatKg(r.residualKg)}</Num>
                      <Num>{formatKg(r.soldKg)}</Num>
                      <Num>{formatKes(r.revenueKes, { whole: true })}</Num>
                      <Num>{formatKg(r.disposedKg)}</Num>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t bg-muted/40 font-medium">
                  <tr>
                    <td className="px-4 py-2.5" colSpan={2}>
                      Total
                    </td>
                    <Num>{formatKg(ind.received.kg)}</Num>
                    <Num>{formatKg(ind.recovered.kg)}</Num>
                    <Num>{formatKg(ind.residual.kg)}</Num>
                    <Num>{formatKg(ind.sold.kg)}</Num>
                    <Num>{formatKes(ind.sold.revenueKes, { whole: true })}</Num>
                    <Num>{formatKg(ind.disposed.kg)}</Num>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </Panel>
    </div>
  )
}

function Num({ children }: { children: React.ReactNode }) {
  return <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{children}</td>
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
