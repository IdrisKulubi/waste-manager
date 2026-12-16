import Link from "next/link"
import { notFound } from "next/navigation"
import { DetailList } from "@/components/records/list-parts"
import { RecordActions } from "@/components/records/record-actions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { deleteIntake, restoreIntake } from "@/lib/actions/intake"
import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatDateTime, formatKg } from "@/lib/format"
import { INTAKE_ROUTE_LABELS, INTAKE_SOURCE_LABELS } from "@/lib/intake/definitions"
import { loadIntake } from "@/lib/intake/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { canDeleteRecord, canEditRecord, canRestoreRecord, WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"
import { cn } from "@/lib/utils"

export const metadata = { title: "MRF intake – Waste Records" }

export default async function IntakePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...rolesForPath("/intake")!)
  if (!isUuid(id)) notFound()
  const row = await loadIntake(user, id)
  if (!row) notFound()
  const edit = canEditRecord(user, row)

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href="/intake" className="text-footnote text-link hover:underline">← MRF intake</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">Intake · {formatDate(row.intakeDate)} {row.intakeTime.slice(0, 5)}</h1>
          {row.isDeleted && <Badge variant="destructive">Deleted</Badge>}
        </div>
      </div>
      {row.isDeleted && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-callout">
          Deleted {formatDateTime(row.deletedAt)}. Reason: {row.deletedReason}
        </p>
      )}
      <DetailList
        rows={[
          ["Received at", row.siteName],
          ["Route", INTAKE_ROUTE_LABELS[row.route]],
          ["Came on", INTAKE_SOURCE_LABELS[row.sourceType]],
          [
            "Truck trip",
            row.truckTripId ? (
              <Link key="t" href={`/trips/${row.truckTripId}`} className="text-link hover:underline">
                {formatRegistration(row.tripRegistration ?? "")} · {formatDate(row.tripDate)} {row.tripArrival?.slice(0, 5)}
              </Link>
            ) : (
              "–"
            ),
          ],
          ["Came from", row.originName ?? "–"],
          [
            "Weight",
            <span key="w" className="tabular-nums">
              {formatKg(row.weightKg)}{" "}
              <Badge variant={row.weightMethod === "estimated" ? "outline" : "secondary"} className="ml-1">
                {WEIGHT_METHOD_LABELS[row.weightMethod]}
              </Badge>
            </span>,
          ],
          ["Notes", row.notes ?? "–"],
          ["Recorded by", `${row.createdByName}, ${formatDateTime(row.createdAt)}`],
        ]}
      />
      <div className="flex flex-wrap items-center gap-3">
        {edit.allowed && (
          <Link href={`/intake/${row.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>Change intake</Link>
        )}
        <RecordActions
          id={row.id}
          noun="intake"
          listHref="/intake"
          canDelete={canDeleteRecord(user, row).allowed}
          canRestore={canRestoreRecord(user, row)}
          onDelete={deleteIntake}
          onRestore={restoreIntake}
        />
        {!edit.allowed && !row.isDeleted && <p className="text-footnote text-muted-foreground">{edit.reason}</p>}
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=intake_load&record=${row.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this intake
        </Link>
      )}
    </div>
  )
}
