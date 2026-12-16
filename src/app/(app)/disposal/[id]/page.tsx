import Link from "next/link"
import { notFound } from "next/navigation"
import { DetailList } from "@/components/records/list-parts"
import { RecordActions } from "@/components/records/record-actions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { deleteDisposal, restoreDisposal } from "@/lib/actions/disposal"
import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { DISPOSAL_SOURCE_LABELS } from "@/lib/disposal/definitions"
import { loadDisposal } from "@/lib/disposal/queries"
import { formatDate, formatDateTime, formatKg } from "@/lib/format"
import { isUuid } from "@/lib/records/page-helpers"
import { canDeleteRecord, canEditRecord, canRestoreRecord, WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"
import { cn } from "@/lib/utils"

export const metadata = { title: "Disposal – Waste Records" }

export default async function DisposalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...rolesForPath("/disposal")!)
  if (!isUuid(id)) notFound()
  const row = await loadDisposal(user, id)
  if (!row) notFound()
  const edit = canEditRecord(user, row)

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href="/disposal" className="text-footnote text-link hover:underline">← Disposal</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">{row.disposalSiteName} · {formatDate(row.disposalDate)}</h1>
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
          ["Dumpsite", row.disposalSiteName],
          ["From site", row.siteName],
          ["What", DISPOSAL_SOURCE_LABELS[row.source]],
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
          <Link href={`/disposal/${row.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>Change disposal</Link>
        )}
        <RecordActions
          id={row.id}
          noun="disposal"
          listHref="/disposal"
          canDelete={canDeleteRecord(user, row).allowed}
          canRestore={canRestoreRecord(user, row)}
          onDelete={deleteDisposal}
          onRestore={restoreDisposal}
        />
        {!edit.allowed && !row.isDeleted && <p className="text-footnote text-muted-foreground">{edit.reason}</p>}
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=disposal&record=${row.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this disposal
        </Link>
      )}
    </div>
  )
}
