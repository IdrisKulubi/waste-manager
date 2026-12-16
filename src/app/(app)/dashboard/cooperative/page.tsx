import Link from "next/link"
import { CategoryBars, GroupedBars, MonthBars } from "@/components/dashboard/charts"
import { chartNote, DashboardFilterBar, DashboardHeader, dashboardTabs, EmptyPanel, KpiTile, Panel } from "@/components/dashboard/dashboard-parts"
import { canAccessPath, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatKes, formatKg } from "@/lib/format"
import {
  addWeights,
  dashboardQueryString,
  estimatedShare,
  GROUP_COLORS,
  monthLabel,
  numberForChart,
  parseDashboardParams,
} from "@/lib/indicators/definitions"
import { activeMembersByGroup, computeIndicators, deliveredByMaterial, loadDashboardOptions, memberActivity, revenueTrend, topBuyers } from "@/lib/indicators/queries"
import { AGE_BANDS, canSeeMemberData, DISABILITIES, DISABILITY_LABELS, SEX_LABELS } from "@/lib/members/definitions"
import { toQueryString } from "@/lib/records/list-params"

export const metadata = { title: "Cooperative dashboard – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

const SEX_SERIES = [
  { key: "female", label: SEX_LABELS.female, color: "var(--chart-3)" },
  { key: "male", label: SEX_LABELS.male, color: "var(--chart-2)" },
  { key: "prefer_not_to_say", label: SEX_LABELS.prefer_not_to_say, color: "var(--chart-5)" },
] as const

/**
 * DSH-02 cooperative dashboard (requirements §9.2). County officers and viewers see
 * aggregates only; the member table is for the cooperative and system administrators (§12.3).
 */
export default async function CooperativeDashboardPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/dashboard/cooperative")!)
  const f = { ...parseDashboardParams(await searchParams), subCountyId: null }
  const scope = { role: user.role, siteId: user.siteId }
  const showMembers = canSeeMemberData(user.role)

  const [ind, materials, groups, buyers, trend, options, people] = await Promise.all([
    computeIndicators(scope, f),
    deliveredByMaterial(scope, f),
    activeMembersByGroup(scope, f),
    topBuyers(scope, f),
    revenueTrend(scope, f),
    loadDashboardOptions(),
    showMembers ? memberActivity(scope, f) : Promise.resolve(null),
  ])

  const query = dashboardQueryString(f)
  const drill = (path: string, material = true) =>
    canAccessPath(user.role, path) && user.role !== "viewer"
      ? `${path}${toQueryString({ from: f.from, to: f.to, site: path === "/payments" ? null : f.siteId, material: material ? f.materialId : null })}`
      : null

  const bySexAge = AGE_BANDS.map((band) => {
    const row: Record<string, string | number> = { label: band }
    for (const s of SEX_SERIES) row[s.key] = groups.filter((g) => g.ageBand === band && g.sex === s.key).reduce((a, g) => a + g.members, 0)
    return row
  })
  const sexesPresent = SEX_SERIES.filter((s) => groups.some((g) => g.sex === s.key))
  const byDisability = DISABILITIES.map((d) => ({ key: d, label: DISABILITY_LABELS[d], members: groups.filter((g) => g.disability === d).reduce((a, g) => a + g.members, 0) }))
  const paymentsNote = f.siteId || f.materialId ? "Payments are not recorded by site or material: the period only" : null

  return (
    <div className="space-y-6">
      <DashboardHeader title="Cooperative dashboard" description="Members' deliveries, sales and payments. Deleted records never count." tabs={dashboardTabs(user.role, "coop", query)} />

      <DashboardFilterBar
        filters={f}
        clearHref="/dashboard/cooperative"
        sites={options.sites}
        materials={options.materials.map((m) => ({ value: m.value, label: `${m.label} (${m.code})` }))}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KpiTile label="Active members" color="neutral" value={ind.activeMembers.toLocaleString("en-KE")} sub="With a delivery in the period" />
        <KpiTile
          label="kg delivered"
          color="recovered"
          value={formatKg(ind.delivered.kg)}
          estimated={estimatedShare(ind.delivered)}
          sub={ind.kgPerMember === null ? null : `${formatKg(ind.kgPerMember)} per active member`}
          href={drill("/deliveries")}
        />
        <KpiTile label="Sales revenue" color="sold" value={formatKes(ind.sold.revenueKes, { whole: true })} sub={`${formatKg(ind.sold.kg)} sold`} href={drill("/sales")} />
        <KpiTile
          label="Average price"
          color="sold"
          value={ind.averagePrice === null ? "–" : `${formatKes(ind.averagePrice)}/kg`}
          title={ind.averagePrice === null ? "No sales in this period" : undefined}
          sub="Revenue ÷ kg sold"
        />
        <KpiTile
          label="Payments to members"
          color="payments"
          value={formatKes(ind.payments.kes, { whole: true })}
          sub={paymentsNote ?? `${ind.payments.payments.toLocaleString("en-KE")} payment${ind.payments.payments === 1 ? "" : "s"}`}
          href={drill("/payments", false)}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Revenue by month" note={chartNote(trend.range, undefined, "last 12 months")} className="lg:col-span-2">
          <MonthBars
            label="Sales revenue per month, in KES"
            unit="kes"
            data={trend.rows.map((r) => ({ label: monthLabel(r.month), revenue: numberForChart(r.revenue) }))}
            series={{ key: "revenue", label: "Revenue", color: "var(--indicator-sold)" }}
          />
        </Panel>

        <Panel title="kg delivered by material" note={chartNote(f, estimatedShare(addWeights(...materials)))}>
          {materials.length === 0 ? (
            <EmptyPanel />
          ) : (
            <CategoryBars
              label="kg delivered by members, by material"
              unit="kg"
              seriesLabel="Delivered"
              data={materials.map((m) => ({ label: m.code, value: numberForChart(m.kg), color: GROUP_COLORS[m.group] ?? "var(--chart-6)" }))}
            />
          )}
        </Panel>

        <Panel title="Active members by sex and age band" note={chartNote(f)}>
          {groups.length === 0 ? (
            <EmptyPanel />
          ) : (
            <>
              <GroupedBars label="Active members by age band and sex" unit="members" data={bySexAge} series={[...sexesPresent]} />
              <table className="mt-4 w-full text-callout">
                <caption className="pb-1 text-left text-footnote text-muted-foreground">By difficulty (disability)</caption>
                <tbody className="divide-y">
                  {byDisability.map((d) => (
                    <tr key={d.key}>
                      <td className="py-1.5">{d.label}</td>
                      <td className="py-1.5 text-right tabular-nums">{d.members}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Top buyers by revenue" note={chartNote(f)}>
          {buyers.length === 0 ? (
            <EmptyPanel>No sales for these filters.</EmptyPanel>
          ) : (
            <table className="w-full text-callout">
              <thead className="text-left text-footnote text-muted-foreground">
                <tr>
                  <th className="pb-2 font-medium">Buyer</th>
                  <th className="pb-2 text-right font-medium">Weight</th>
                  <th className="pb-2 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {buyers.map((b) => (
                  <tr key={b.buyerId}>
                    <td className="py-2 pr-2">{b.name}</td>
                    <td className="py-2 text-right tabular-nums whitespace-nowrap">{formatKg(b.kg)}</td>
                    <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap">{formatKes(b.revenueKes, { whole: true })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>

        {people && (
          <Panel title="Members" note={chartNote(f, undefined, "members with a delivery or payment in the period")}>
            {people.length === 0 ? (
              <EmptyPanel>No deliveries or payments for these filters.</EmptyPanel>
            ) : (
              <table className="w-full text-callout">
                <thead className="text-left text-footnote text-muted-foreground">
                  <tr>
                    <th className="pb-2 font-medium">Member</th>
                    <th className="pb-2 text-right font-medium">Delivered</th>
                    <th className="pb-2 text-right font-medium">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {people.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-2">
                        <Link href={`/members/${m.id}`} className="hover:underline">
                          {m.fullName}
                        </Link>
                        <span className="block text-footnote text-muted-foreground">{m.memberNo}</span>
                      </td>
                      <td className="py-2 text-right tabular-nums whitespace-nowrap">{formatKg(m.kg)}</td>
                      <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap">{formatKes(m.paidKes, { whole: true })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        )}
      </div>
    </div>
  )
}
