import Link from "next/link"
import { EmptyList, FilterBar, FilterDate, FilterSelect, ListHeader, Pagination, ResultBar, Stat } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatKes } from "@/lib/format"
import { loadMemberPicker } from "@/lib/members/queries"
import { PAYMENT_ROLES, parsePaymentParams, paymentParamsToQuery } from "@/lib/payments/definitions"
import { loadPaymentPage } from "@/lib/payments/queries"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@/lib/sales/definitions"
import { cn } from "@/lib/utils"

export const metadata = { title: "Payments to members – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

/** MEM-04: payments to members (record only), with filters, totals and export. */
export default async function PaymentsPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...PAYMENT_ROLES)
  const p = parsePaymentParams(await searchParams)
  const isAdmin = user.role === "sys_admin"
  if (!isAdmin) p.deleted = false
  const [data, members] = await Promise.all([loadPaymentPage(user, p), loadMemberPicker()])
  const query = paymentParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values({ ...query, deleted: null }).some(Boolean)
  const t = data.totals
  const exportQuery = toQueryString({ ...query, deleted: null })

  return (
    <div className="space-y-6">
      <ListHeader title="Payments to members" description="Money paid to members for their deliveries. A record only." newHref="/payments/new" newLabel="Record payment" />

      <FilterBar clearHref="/payments" filtered={filtered} showDeleted={isAdmin ? p.deleted : null}>
        <FilterDate label="From" name="from" value={p.from} />
        <FilterDate label="To" name="to" value={p.to} />
        <FilterSelect label="Member" name="member" value={p.memberId} all="All members" options={members.all} />
        <FilterSelect label="Paid by" name="method" value={p.method} all="Any method" options={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))} />
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Payments" value={t.payments.toLocaleString("en-KE")} />
        <Stat label="Total paid" value={formatKes(t.kes, { whole: true })} />
      </div>

      <ResultBar matched={data.matched} noun={["payment", "payments"]} filtered={filtered} exportHref={t.payments > 0 ? `/api/export/payments${exportQuery}` : null} />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="payments" newHref="/payments/new" newLabel="Record a payment" />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-callout">
            <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Member</th>
                <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Paid by</th>
                <th className="hidden px-4 py-2.5 font-medium md:table-cell">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.rows.map((r) => (
                <tr key={r.id} className={cn("relative hover:bg-muted/50", r.isDeleted && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <Link href={`/payments/${r.id}`} className="after:absolute after:inset-0">{formatDate(r.paymentDate)}</Link>
                    {r.isDeleted && <Badge variant="destructive" className="ml-2">Deleted</Badge>}
                  </td>
                  <td className="px-4 py-2.5">
                    {r.memberName} <span className="text-muted-foreground">{r.memberNo}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKes(r.amountKes)}</td>
                  <td className="hidden px-4 py-2.5 sm:table-cell">{PAYMENT_METHOD_LABELS[r.method]}</td>
                  <td className="hidden px-4 py-2.5 md:table-cell">{r.reference ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={p.page} pages={pages} basePath="/payments" query={query} />
    </div>
  )
}
