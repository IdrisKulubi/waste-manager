import Link from "next/link"
import { notFound } from "next/navigation"
import { DetailList } from "@/components/records/list-parts"
import { RecordActions } from "@/components/records/record-actions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { deleteDelivery, restoreDelivery } from "@/lib/actions/deliveries"
import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadDelivery } from "@/lib/deliveries/queries"
import { formatDate, formatDateTime, formatKes, formatKg } from "@/lib/format"
import { canSeeMemberData, canSeeMemberNames } from "@/lib/members/definitions"
import { isUuid } from "@/lib/records/page-helpers"
import { canDeleteRecord, canEditRecord, canRestoreRecord, WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { cn } from "@/lib/utils"

export const metadata = { title: "Delivery – Waste Records" }

export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...rolesForPath("/deliveries")!)
  if (!isUuid(id)) notFound()
  const row = await loadDelivery(user, id)
  if (!row) notFound()
  const edit = canEditRecord(user, row)
  const names = canSeeMemberNames(user.role)

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/deliveries" className="text-footnote text-link hover:underline">← Deliveries</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">
            {row.materialName} · {formatKg(row.weightKg)}
          </h1>
          {row.isDeleted && <Badge variant="destructive">Deleted</Badge>}
        </div>
        <p className="text-callout text-muted-foreground">{formatDate(row.deliveryDate)}</p>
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
            !names ? (
              "Hidden (totals only for your role)"
            ) : canSeeMemberData(user.role) ? (
              <Link key="m" href={`/members/${row.memberId}`} className="text-link hover:underline">
                {row.memberName} ({row.memberNo})
              </Link>
            ) : (
              `${row.memberName} (${row.memberNo})`
            ),
          ],
          ["Site", row.siteName],
          ["Weighed or estimated", WEIGHT_METHOD_LABELS[row.weightMethod]],
          ["Rate", row.rateKesPerKg ? `${formatKes(row.rateKesPerKg)}/kg` : "–"],
          ["Value", row.valueKes ? formatKes(row.valueKes) : "–"],
          [
            "Intake load",
            row.intakeLoadId ? (
              <Link key="i" href={`/intake/${row.intakeLoadId}`} className="text-link hover:underline">
                {formatDate(row.intakeDate)} · route {row.intakeRoute}
              </Link>
            ) : (
              "–"
            ),
          ],
          ["Notes", row.notes ?? "–"],
          ["Recorded by", `${row.createdByName}, ${formatDateTime(row.createdAt)}`],
        ]}
      />

      <div className="flex flex-wrap items-center gap-3">
        {edit.allowed && (
          <Link href={`/deliveries/${row.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>Change delivery</Link>
        )}
        <RecordActions
          id={row.id}
          noun="delivery"
          listHref="/deliveries"
          canDelete={canDeleteRecord(user, row).allowed}
          canRestore={canRestoreRecord(user, row)}
          onDelete={deleteDelivery}
          onRestore={restoreDelivery}
        />
        {!edit.allowed && !row.isDeleted && user.role !== "county_officer" && user.role !== "coop_admin" && <p className="text-footnote text-muted-foreground">{edit.reason}</p>}
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=member_delivery&record=${row.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this delivery
        </Link>
      )}
    </div>
  )
}
