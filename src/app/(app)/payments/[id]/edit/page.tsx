import Link from "next/link"
import { notFound } from "next/navigation"
import { requireRole } from "@/lib/auth/session"
import { loadMemberPicker } from "@/lib/members/queries"
import { PAYMENT_ROLES, paymentEditDecision } from "@/lib/payments/definitions"
import { loadPayment } from "@/lib/payments/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { todayNairobi } from "@/lib/time"
import { PaymentForm } from "../../payment-form"

export const metadata = { title: "Change payment – Waste Records" }

export default async function EditPaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...PAYMENT_ROLES)
  if (!isUuid(id)) notFound()
  const [row, members] = await Promise.all([loadPayment(user, id), loadMemberPicker()])
  if (!row) notFound()
  const d = paymentEditDecision(user.role, row.isDeleted)
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href={`/payments/${id}`} className="text-footnote text-link hover:underline">← Payment details</Link>
        <h1 className="text-title-1">Change payment</h1>
      </div>
      {!d.allowed ? (
        <p className="rounded-md border p-4 text-callout">{d.reason}</p>
      ) : (
        <PaymentForm
          mode="edit"
          paymentId={id}
          defaults={{
            paymentDate: row.paymentDate,
            memberId: row.memberId,
            amountKes: row.amountKes,
            method: row.method,
            reference: row.reference ?? "",
            periodStart: row.periodStart ?? "",
            periodEnd: row.periodEnd ?? "",
            notes: row.notes ?? "",
          }}
          members={members.all}
          needsReason={d.needsReason}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
