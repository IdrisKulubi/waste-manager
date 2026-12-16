import Link from "next/link"
import { EmptyList, FilterBar, FilterDate, FilterSelect, ListHeader, Pagination, ResultBar, Stat } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatKes, formatKg } from "@/lib/format"
import { loadSitesByType } from "@/lib/intake/queries"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { PAYMENT_STATUS_LABELS, PAYMENT_STATUSES, parseSaleParams, saleParamsToQuery } from "@/lib/sales/definitions"
import { loadBuyerOptions, loadSalePage } from "@/lib/sales/queries"
import { loadMaterialOptions } from "@/lib/sorting/queries"
import { cn } from "@/lib/utils"

export const metadata = { title: "Sales – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

/** SAL-02: sales with filters (date, buyer, material, site, payment status), totals and exports. */
export default async function SalesListPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/sales")!)
  const p = parseSaleParams(await searchParams)
  const isAdmin = user.role === "sys_admin"
  if (!isAdmin) p.deleted = false
  const [data, sites, buyers, materials] = await Promise.all([loadSalePage(user, p), loadSitesByType(), loadBuyerOptions(), loadMaterialOptions()])

  const query = saleParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values({ ...query, deleted: null }).some(Boolean)
  const newHref = RECORDING_ROLES.includes(user.role) ? "/sales/new" : undefined
  const t = data.totals
  const exportQuery = toQueryString({ ...query, deleted: null })

  return (
    <div className="space-y-6">
      <ListHeader title="Sales" description="What was sold, to whom and for how much." newHref={newHref} newLabel="Record sale" />

      <FilterBar clearHref="/sales" filtered={filtered} showDeleted={isAdmin ? p.deleted : null}>
        <FilterDate label="From" name="from" value={p.from} />
        <FilterDate label="To" name="to" value={p.to} />
        <FilterSelect label="Buyer" name="buyer" value={p.buyerId} all="All buyers" options={buyers.all} />
        <FilterSelect label="Material" name="material" value={p.materialId} all="All materials" options={materials} />
        <FilterSelect label="Payment" name="status" value={p.paymentStatus} all="Paid and pending" options={PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABELS[s] }))} />
        {!isSiteBound(user.role) && <FilterSelect label="Site" name="site" value={p.siteId} all="All sites" options={sites.all} />}
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sales" value={t.sales.toLocaleString("en-KE")} />
        <Stat label="Weight sold" value={formatKg(t.kg)} />
        <Stat label="Value" value={formatKes(t.kes, { whole: true })} />
        <Stat label="Pending payment" value={formatKes(t.pendingKes, { whole: true })} />
      </div>

      <ResultBar
        matched={data.matched}
        noun={["sale", "sales"]}
        filtered={filtered}
        exportHref={t.sales > 0 ? `/api/export/sales${exportQuery}` : null}
        linesExportHref={t.sales > 0 ? `/api/export/sales${exportQuery}${exportQuery ? "&" : "?"}level=lines` : null}
      />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="sales" newHref={newHref} newLabel="Record a sale" />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <ul className="divide-y md:hidden">
            {data.rows.map((r) => (
              <li key={r.id}>
                <Link href={`/sales/${r.id}`} className={cn("flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/50", r.isDeleted && "opacity-60")}>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.buyerName}</p>
                    <p className="truncate text-footnote text-muted-foreground">
                      {formatDate(r.saleDate)} · {formatKg(r.soldKg)}
                      {r.referenceNo ? ` · ${r.referenceNo}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium tabular-nums">{formatKes(r.totalKes)}</p>
                    <p className="text-footnote text-muted-foreground">{r.isDeleted ? "Deleted" : PAYMENT_STATUS_LABELS[r.paymentStatus]}</p>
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
                  <th className="px-4 py-2.5 font-medium">Buyer</th>
                  <th className="px-4 py-2.5 font-medium">Reference</th>
                  <th className="px-4 py-2.5 text-right font-medium">Materials</th>
                  <th className="px-4 py-2.5 text-right font-medium">Weight</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="px-4 py-2.5 font-medium">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((r) => (
                  <tr key={r.id} className={cn("relative hover:bg-muted/50", r.isDeleted && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Link href={`/sales/${r.id}`} className="after:absolute after:inset-0">{formatDate(r.saleDate)}</Link>
                    </td>
                    <td className="px-4 py-2.5">{r.buyerName}</td>
                    <td className="px-4 py-2.5">{r.referenceNo ?? "–"}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{r.lineCount}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(r.soldKg)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKes(r.totalKes)}</td>
                    <td className="px-4 py-2.5">
                      {r.isDeleted ? (
                        <Badge variant="destructive">Deleted</Badge>
                      ) : r.paymentStatus === "pending" ? (
                        <Badge variant="outline">Pending</Badge>
                      ) : (
                        <span className="text-muted-foreground">Paid</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-medium">
                <tr>
                  <td className="px-4 py-2.5" colSpan={4}>Total, all {t.sales.toLocaleString("en-KE")} matching sales</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(t.kg)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKes(t.kes)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      <Pagination page={p.page} pages={pages} basePath="/sales" query={query} />

      {t.sales > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <MoneyBreakdown title="By material" column="Material" rows={data.byMaterial.map((r) => ({ key: r.label, label: r.label, kg: r.kg, kes: r.kes }))} />
          <MoneyBreakdown title="By buyer" column="Buyer" rows={data.byBuyer.map((r) => ({ key: r.label, label: r.label, kes: r.kes, count: r.count }))} />
        </div>
      )}
    </div>
  )
}

function MoneyBreakdown({ title, column, rows }: { title: string; column: string; rows: { key: string; label: string; kg?: string; kes: string; count?: number }[] }) {
  const showKg = rows.some((r) => r.kg !== undefined)
  return (
    <section className="rounded-xl border bg-card">
      <header className="border-b px-4 py-3">
        <h2 className="text-title-3">{title}</h2>
      </header>
      <table className="w-full text-callout">
        <thead className="text-left text-footnote text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">{column}</th>
            <th className="px-4 py-2 text-right font-medium">{showKg ? "Weight" : "Sales"}</th>
            <th className="px-4 py-2 text-right font-medium">Value</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="px-4 py-2">{r.label}</td>
              <td className="px-4 py-2 text-right tabular-nums">{showKg ? formatKg(r.kg) : r.count}</td>
              <td className="px-4 py-2 text-right tabular-nums">{formatKes(r.kes)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
