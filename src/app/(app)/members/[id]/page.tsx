import Link from "next/link"
import { notFound } from "next/navigation"
import { DetailList, Stat } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { requireRole } from "@/lib/auth/session"
import { subtractDecimal } from "@/lib/decimal"
import { formatDate, formatDateTime, formatKes, formatKg } from "@/lib/format"
import { DISABILITY_LABELS, MEMBER_DATA_ROLES, MEMBER_STATUS_LABELS, SEX_LABELS } from "@/lib/members/definitions"
import { loadMember } from "@/lib/members/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { PAYMENT_METHOD_LABELS } from "@/lib/sales/definitions"
import { cn } from "@/lib/utils"

export const metadata = { title: "Member – Waste Records" }

/** One member's details and summary (MEM-05): kg delivered, value, payments, balance. */
export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...MEMBER_DATA_ROLES)
  if (!isUuid(id)) notFound()
  const m = await loadMember(id)
  if (!m) notFound()
  const s = m.summary

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <Link href="/members" className="text-footnote text-link hover:underline">← Members</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">{m.fullName}</h1>
          <Badge variant={m.status === "active" ? "secondary" : "outline"}>{MEMBER_STATUS_LABELS[m.status]}</Badge>
          {!m.consentGiven && <Badge variant="outline" className="border-warning text-warning">No consent</Badge>}
        </div>
        <p className="text-callout text-muted-foreground tabular-nums">{m.memberNo}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Delivered" value={formatKg(s.kg)} sub={`${s.deliveries} deliver${s.deliveries === 1 ? "y" : "ies"}`} />
        <Stat label="Value of deliveries" value={formatKes(s.valueKes)} sub="where a rate was entered" />
        <Stat label="Paid" value={formatKes(s.paidKes)} sub={`${s.payments} payment${s.payments === 1 ? "" : "s"}`} />
        <Stat label="Balance" value={formatKes(subtractDecimal(s.valueKes, s.paidKes))} sub="value − paid, all time" />
      </div>

      <DetailList
        rows={[
          ["National ID", m.nationalId ?? "–"],
          ["Phone", m.phone ?? "–"],
          ["Sex", SEX_LABELS[m.sex]],
          ["Age band", m.ageBand],
          ["Difficulty", DISABILITY_LABELS[m.disability]],
          ["Sub-county", m.subCountyName],
          ["Main site", m.mainSiteName],
          ["Materials", m.materials.length ? m.materials.map((x) => x.name).join(", ") : "–"],
          ["Date joined", formatDate(m.dateJoined)],
          ["Consent", m.consentGiven ? `Recorded ${formatDate(m.consentDate)}` : "Not recorded"],
          ["Notes", m.notes ?? "–"],
          ["Added", formatDateTime(m.createdAt)],
        ]}
      />

      <div className="flex flex-wrap gap-3">
        <Link href={`/members/${m.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>Change details</Link>
        <Link href={`/payments/new?member=${m.id}`} className={cn(buttonVariants({ variant: "outline" }), "h-11 sm:h-10")}>Record payment</Link>
        <Link href={`/deliveries?member=${m.id}`} className={cn(buttonVariants({ variant: "outline" }), "h-11 sm:h-10")}>All deliveries</Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border bg-card">
          <h2 className="border-b px-4 py-3 text-title-3">Latest deliveries</h2>
          {m.deliveries.length === 0 ? (
            <p className="px-4 py-3 text-callout text-muted-foreground">None yet.</p>
          ) : (
            <ul className="divide-y text-callout">
              {m.deliveries.map((d) => (
                <li key={d.id}>
                  <Link href={`/deliveries/${d.id}`} className="flex justify-between gap-3 px-4 py-2.5 hover:bg-muted/50">
                    <span>{formatDate(d.date)} · {d.material}</span>
                    <span className="tabular-nums">{formatKg(d.kg)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-xl border bg-card">
          <h2 className="border-b px-4 py-3 text-title-3">Latest payments</h2>
          {m.payments.length === 0 ? (
            <p className="px-4 py-3 text-callout text-muted-foreground">None yet.</p>
          ) : (
            <ul className="divide-y text-callout">
              {m.payments.map((p) => (
                <li key={p.id}>
                  <Link href={`/payments/${p.id}`} className="flex justify-between gap-3 px-4 py-2.5 hover:bg-muted/50">
                    <span>{formatDate(p.date)} · {PAYMENT_METHOD_LABELS[p.method]}</span>
                    <span className="tabular-nums">{formatKes(p.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=member&record=${m.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this member
        </Link>
      )}
    </div>
  )
}
