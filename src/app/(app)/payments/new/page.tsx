import Link from "next/link"
import { requireRole } from "@/lib/auth/session"
import { loadMemberPicker } from "@/lib/members/queries"
import { PAYMENT_ROLES } from "@/lib/payments/definitions"
import { todayNairobi } from "@/lib/time"
import { PaymentForm } from "../payment-form"

export const metadata = { title: "Record payment – Waste Records" }

export default async function NewPaymentPage({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  await requireRole(...PAYMENT_ROLES)
  const [{ member }, members] = await Promise.all([searchParams, loadMemberPicker()])
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/payments" className="text-footnote text-link hover:underline">← Payments</Link>
        <h1 className="text-title-1">Record payment to a member</h1>
        <p className="text-callout text-muted-foreground">A record of money paid. Nothing is sent from here.</p>
      </div>
      <PaymentForm mode="create" defaults={{ memberId: member ?? "" }} members={members.all} needsReason={false} today={todayNairobi()} />
    </div>
  )
}
