import Link from "next/link"
import { notFound } from "next/navigation"
import { DetailList } from "@/components/records/list-parts"
import { RecordActions } from "@/components/records/record-actions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { deleteSale, restoreSale } from "@/lib/actions/sales"
import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatDateTime, formatKes, formatKg } from "@/lib/format"
import { isUuid } from "@/lib/records/page-helpers"
import { canDeleteRecord, canEditRecord, canRestoreRecord } from "@/lib/records/rules"
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/lib/sales/definitions"
import { loadSale } from "@/lib/sales/queries"
import { cn } from "@/lib/utils"

export const metadata = { title: "Sale – Waste Records" }

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...rolesForPath("/sales")!)
  if (!isUuid(id)) notFound()
  const row = await loadSale(user, id)
  if (!row) notFound()
  const edit = canEditRecord(user, row)

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/sales" className="text-footnote text-link hover:underline">← Sales</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">{row.buyerName} · {formatDate(row.saleDate)}</h1>
          {row.isDeleted ? (
            <Badge variant="destructive">Deleted</Badge>
          ) : (
            <Badge variant={row.paymentStatus === "pending" ? "outline" : "secondary"}>{PAYMENT_STATUS_LABELS[row.paymentStatus]}</Badge>
          )}
        </div>
      </div>
      {row.isDeleted && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-callout">
          Deleted {formatDateTime(row.deletedAt)}. Reason: {row.deletedReason}
        </p>
      )}

      <section className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-callout">
          <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Material</th>
              <th className="px-4 py-2.5 text-right font-medium">Weight</th>
              <th className="px-4 py-2.5 text-right font-medium">Price/kg</th>
              <th className="px-4 py-2.5 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {row.lines.map((l) => (
              <tr key={l.materialId}>
                <td className="px-4 py-2.5">{l.materialName}</td>
                <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(l.weightKg)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKes(l.priceKesPerKg)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKes(l.lineTotalKes)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t bg-muted/40 font-medium">
            <tr>
              <td className="px-4 py-2.5">Total</td>
              <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(row.soldKg)}</td>
              <td />
              <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKes(row.totalKes)}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <DetailList
        rows={[
          ["Buyer", row.buyerName],
          ["Reference no.", row.referenceNo ?? "–"],
          ["Sold from", row.siteName],
          ["Payment", row.paymentMethod ? `${PAYMENT_STATUS_LABELS[row.paymentStatus]}, ${PAYMENT_METHOD_LABELS[row.paymentMethod]}` : PAYMENT_STATUS_LABELS[row.paymentStatus]],
          ["Notes", row.notes ?? "–"],
          ["Recorded by", `${row.createdByName}, ${formatDateTime(row.createdAt)}`],
        ]}
      />

      <div className="flex flex-wrap items-center gap-3">
        {edit.allowed && (
          <Link href={`/sales/${row.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>Change sale</Link>
        )}
        <RecordActions
          id={row.id}
          noun="sale"
          listHref="/sales"
          canDelete={canDeleteRecord(user, row).allowed}
          canRestore={canRestoreRecord(user, row)}
          onDelete={deleteSale}
          onRestore={restoreSale}
        />
        {!edit.allowed && !row.isDeleted && <p className="text-footnote text-muted-foreground">{edit.reason}</p>}
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=sale&record=${row.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this sale
        </Link>
      )}
    </div>
  )
}
