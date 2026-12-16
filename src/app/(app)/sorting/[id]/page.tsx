import Link from "next/link"
import { notFound } from "next/navigation"
import { DetailList } from "@/components/records/list-parts"
import { RecordActions } from "@/components/records/record-actions"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { deleteSorting, restoreSorting } from "@/lib/actions/sorting"
import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatDateTime, formatKg, formatPct } from "@/lib/format"
import { isUuid } from "@/lib/records/page-helpers"
import { canDeleteRecord, canEditRecord, canRestoreRecord, WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { sortingSummary } from "@/lib/sorting/definitions"
import { loadSortingBatch } from "@/lib/sorting/queries"
import { cn } from "@/lib/utils"

export const metadata = { title: "Sorting batch – Waste Records" }

export default async function SortingBatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...rolesForPath("/sorting")!)
  if (!isUuid(id)) notFound()
  const batch = await loadSortingBatch(user, id)
  if (!batch) notFound()
  const edit = canEditRecord(user, batch)
  const summary = sortingSummary(batch.lines, batch.residualKg)

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/sorting" className="text-footnote text-link hover:underline">← Sorting</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">Sorting · {formatDate(batch.sortDate)}</h1>
          {batch.isDeleted && <Badge variant="destructive">Deleted</Badge>}
        </div>
      </div>
      {batch.isDeleted && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-callout">
          Deleted {formatDateTime(batch.deletedAt)}. Reason: {batch.deletedReason}
        </p>
      )}

      <section className="overflow-hidden rounded-xl border bg-card">
        <table className="w-full text-callout">
          <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Material</th>
              <th className="px-4 py-2.5 text-right font-medium">Weight</th>
              <th className="px-4 py-2.5 font-medium">Method</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {batch.lines.map((l) => (
              <tr key={l.materialId}>
                <td className="px-4 py-2.5">{l.materialName}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{formatKg(l.weightKg)}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{WEIGHT_METHOD_LABELS[l.weightMethod]}</td>
              </tr>
            ))}
            {batch.lines.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-3 text-muted-foreground">No materials recovered.</td>
              </tr>
            )}
          </tbody>
          <tfoot className="border-t bg-muted/40">
            <tr className="font-medium">
              <td className="px-4 py-2.5">Recovered</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{formatKg(summary.recovered)}</td>
              <td />
            </tr>
            <tr>
              <td className="px-4 py-2.5">Residual rejected</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{formatKg(batch.residualKg)}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{batch.residualMethod ? WEIGHT_METHOD_LABELS[batch.residualMethod] : ""}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <DetailList
        rows={[
          ["MRF", batch.siteName],
          ["Recovery rate", summary.rate === null ? "–" : formatPct(summary.rate)],
          [
            "Intake sorted",
            batch.intakeLoadId ? (
              <Link key="i" href={`/intake/${batch.intakeLoadId}`} className="text-link hover:underline">
                {formatDate(batch.intakeDate)} · route {batch.intakeRoute} · {formatKg(batch.intakeKg)}
              </Link>
            ) : (
              "–"
            ),
          ],
          ["Notes", batch.notes ?? "–"],
          ["Recorded by", `${batch.createdByName}, ${formatDateTime(batch.createdAt)}`],
        ]}
      />

      <div className="flex flex-wrap items-center gap-3">
        {edit.allowed && (
          <Link href={`/sorting/${batch.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>Change batch</Link>
        )}
        <RecordActions
          id={batch.id}
          noun="batch"
          listHref="/sorting"
          canDelete={canDeleteRecord(user, batch).allowed}
          canRestore={canRestoreRecord(user, batch)}
          onDelete={deleteSorting}
          onRestore={restoreSorting}
        />
        {!edit.allowed && !batch.isDeleted && <p className="text-footnote text-muted-foreground">{edit.reason}</p>}
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=sorting_batch&record=${batch.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this batch
        </Link>
      )}
    </div>
  )
}
