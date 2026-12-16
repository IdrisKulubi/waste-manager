import Link from "next/link"
import { notFound } from "next/navigation"
import { DetailList } from "@/components/records/list-parts"
import { RecordActions } from "@/components/records/record-actions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { deletePayment, restorePayment } from "@/lib/actions/payments"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatDateTime, formatKes } from "@/lib/format"
import { PAYMENT_ROLES, paymentEditDecision } from "@/lib/payments/definitions"
import { loadPayment } from "@/lib/payments/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { PAYMENT_METHOD_LABELS } from "@/lib/sales/definitions"
import { cn } from "@/lib/utils"

export const metadata = { title: "Payment – Waste Records" }

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...PAYMENT_ROLES)
  if (!isUuid(id)) notFound()
  const row = await loadPayment(user, id)
  if (!row) notFound()
  const d = paymentEditDecision(user.role, row.isDeleted)
  const period = row.periodStart || row.periodEnd ? `${formatDate(row.periodStart) || "…"} – ${formatDate(row.periodEnd) || "…"}` : "–"

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/payments" className="text-footnote text-link hover:underline">← Payments</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">{formatKes(row.amountKes)} to {row.memberName}</h1>
          {row.isDeleted && <Badge variant="destructive">Deleted</Badge>}
        </div>
        <p className="text-callout text-muted-foreground">{formatDate(row.paymentDate)}</p>
      </div>
      {row.isDeleted && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-callout">
          Deleted {formatDateTime(row.deletedAt)}. Reason: {row.deletedReason}
        </p>
      )}
      <DetailList
        rows={[
          [
            "Member",
            <Link key="m" href={`/members/${row.memberId}`} className="text-link hover:underline">
              {row.memberName} ({row.memberNo})
            </Link>,
          ],
          ["Paid by", PAYMENT_METHOD_LABELS[row.method]],
          ["Reference", row.reference ?? "–"],
          ["Period covered", period],
          ["Notes", row.notes ?? "–"],
          ["Recorded by", `${row.createdByName}, ${formatDateTime(row.createdAt)}`],
        ]}
      />
      <div className="flex flex-wrap items-center gap-3">
        {d.allowed && (
          <Link href={`/payments/${row.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>Change payment</Link>
        )}
        <RecordActions
          id={row.id}
          noun="payment"
          listHref="/payments"
          canDelete={d.allowed}
          canRestore={user.role === "sys_admin" && row.isDeleted}
          onDelete={deletePayment}
          onRestore={restorePayment}
        />
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=member_payment&record=${row.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this payment
        </Link>
      )}
    </div>
  )
}
