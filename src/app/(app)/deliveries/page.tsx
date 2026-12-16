import Link from "next/link"
import { Breakdown, EmptyList, FilterBar, FilterDate, FilterSelect, ListHeader, Pagination, ResultBar, Stat } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { ratio } from "@/lib/decimal"
import { deliveryParamsToQuery, parseDeliveryParams } from "@/lib/deliveries/definitions"
import { loadDeliveryPage } from "@/lib/deliveries/queries"
import { formatDate, formatKes, formatKg, formatPct } from "@/lib/format"
import { loadSitesByType } from "@/lib/intake/queries"
import { canSeeMemberNames } from "@/lib/members/definitions"
import { loadMemberPicker } from "@/lib/members/queries"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { RECORDING_ROLES, WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { loadMaterialOptions } from "@/lib/sorting/queries"
import { cn } from "@/lib/utils"

export const metadata = { title: "Member deliveries – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

/** DEL-03: deliveries by member, site, material and period, with totals and export. */
export default async function DeliveriesPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/deliveries")!)
  const p = parseDeliveryParams(await searchParams)
  const isAdmin = user.role === "sys_admin"
  if (!isAdmin) p.deleted = false
  const names = canSeeMemberNames(user.role)
  if (!names) p.memberId = null
  const [data, sites, members, materials] = await Promise.all([
    loadDeliveryPage(user, p),
    loadSitesByType(),
    names ? loadMemberPicker() : Promise.resolve({ form: [], all: [] }),
    loadMaterialOptions(),
  ])

  const query = deliveryParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values({ ...query, deleted: null }).some(Boolean)
  const newHref = RECORDING_ROLES.includes(user.role) ? "/deliveries/new" : undefined
  const t = data.totals
  const estShare = ratio(t.estimatedKg, t.kg)
  const exportQuery = toQueryString({ ...query, deleted: null })

  return (
    <div className="space-y-6">
      <ListHeader title="Member deliveries" description="What cooperative members brought in, by material." newHref={newHref} newLabel="Record delivery" />

      <FilterBar clearHref="/deliveries" filtered={filtered} showDeleted={isAdmin ? p.deleted : null}>
        <FilterDate label="From" name="from" value={p.from} />
        <FilterDate label="To" name="to" value={p.to} />
        {names && <FilterSelect label="Member" name="member" value={p.memberId} all="All members" options={members.all} />}
        <FilterSelect label="Material" name="material" value={p.materialId} all="All materials" options={materials} />
        {!isSiteBound(user.role) && <FilterSelect label="Site" name="site" value={p.siteId} all="All sites" options={sites.all} />}
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Deliveries" value={t.deliveries.toLocaleString("en-KE")} />
        <Stat label="Members" value={t.members.toLocaleString("en-KE")} sub="who delivered" />
        <Stat label="Weight" value={formatKg(t.kg)} sub={estShare === null ? undefined : `${formatPct(estShare)} estimated`} />
        <Stat label="Value" value={formatKes(t.valueKes, { whole: true })} sub="where a rate was entered" />
      </div>

      <ResultBar matched={data.matched} noun={["delivery", "deliveries"]} filtered={filtered} exportHref={t.deliveries > 0 ? `/api/export/deliveries${exportQuery}` : null} />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="deliveries" newHref={newHref} newLabel="Record a delivery" />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {data.rows.map((r) => (
              <li key={r.id}>
                <Link href={`/deliveries/${r.id}`} className={cn("flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/50", r.isDeleted && "opacity-60")}>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{names ? r.memberName : r.materialName}</p>
                    <p className="truncate text-footnote text-muted-foreground">
                      {formatDate(r.deliveryDate)} · {names ? `${r.materialName} · ` : ""}
                      {r.siteName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium tabular-nums">{formatKg(r.weightKg)}</p>
                    <p className="text-footnote text-muted-foreground">{r.isDeleted ? "Deleted" : r.valueKes ? formatKes(r.valueKes) : WEIGHT_METHOD_LABELS[r.weightMethod]}</p>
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
                  {names && <th className="px-4 py-2.5 font-medium">Member</th>}
                  <th className="px-4 py-2.5 font-medium">Material</th>
                  <th className="px-4 py-2.5 font-medium">Site</th>
                  <th className="px-4 py-2.5 text-right font-medium">Weight</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((r) => (
                  <tr key={r.id} className={cn("relative hover:bg-muted/50", r.isDeleted && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Link href={`/deliveries/${r.id}`} className="after:absolute after:inset-0">{formatDate(r.deliveryDate)}</Link>
                      {r.isDeleted && <Badge variant="destructive" className="ml-2">Deleted</Badge>}
                    </td>
                    {names && (
                      <td className="px-4 py-2.5">
                        {r.memberName} <span className="text-muted-foreground">{r.memberNo}</span>
                      </td>
                    )}
                    <td className="px-4 py-2.5">{r.materialName}</td>
                    <td className="px-4 py-2.5">{r.siteName}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(r.weightKg)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">{WEIGHT_METHOD_LABELS[r.weightMethod]}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{r.valueKes ? formatKes(r.valueKes) : "–"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-medium">
                <tr>
                  <td className="px-4 py-2.5" colSpan={names ? 4 : 3}>Total, all {t.deliveries.toLocaleString("en-KE")} matching deliveries</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(t.kg)}</td>
                  <td />
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKes(t.valueKes)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <Pagination page={p.page} pages={pages} basePath="/deliveries" query={query} />

      {t.deliveries > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Breakdown title="By material" column="Material" countLabel="Deliveries" rows={data.byMaterial.map((r) => ({ key: r.id, label: r.label, count: r.count, kg: r.kg }))} />
          {names && data.byMember.length > 0 && (
            <Breakdown title="By member" note="Top 20 by weight" column="Member" countLabel="Deliveries" rows={data.byMember.map((r) => ({ key: r.id, label: r.label, count: r.count, kg: r.kg }))} />
          )}
        </div>
      )}
    </div>
  )
}
