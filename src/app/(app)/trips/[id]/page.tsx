import Link from "next/link"
import { notFound } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatDateTime, formatKg } from "@/lib/format"
import { canDeleteRecord, canEditRecord, canRestoreRecord, WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"
import { LOAD_TYPE_LABELS } from "@/lib/trips/definitions"
import { loadTrip } from "@/lib/trips/queries"
import { cn } from "@/lib/utils"
import { TripActions } from "./trip-actions"

export const metadata = { title: "Truck trip – Waste Records" }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...rolesForPath("/trips")!)
  if (!UUID_RE.test(id)) notFound()
  const trip = await loadTrip(user, id)
  if (!trip) notFound()

  const edit = canEditRecord(user, trip)
  const del = canDeleteRecord(user, trip)
  const restore = canRestoreRecord(user, trip)

  const rows: [string, React.ReactNode][] = [
    ["Date", formatDate(trip.tripDate)],
    ["Arrival time", trip.arrivalTime.slice(0, 5)],
    ["Vehicle", formatRegistration(trip.registration)],
    ["Driver", trip.driverName ?? "–"],
    ["Came from", trip.wardName ? `${trip.wardName}, ${trip.subCountyName}` : trip.subCountyName],
    ["Destination", trip.siteName],
    ["Load type", LOAD_TYPE_LABELS[trip.loadType]],
    [
      "Weight",
      <span key="w" className="tabular-nums">
        {formatKg(trip.weightKg)}{" "}
        <Badge variant={trip.weightMethod === "estimated" ? "outline" : "secondary"} className="ml-1">
          {WEIGHT_METHOD_LABELS[trip.weightMethod]}
        </Badge>
      </span>,
    ],
    ["Notes", trip.notes ?? "–"],
    ["Recorded by", `${trip.createdByName}, ${formatDateTime(trip.createdAt)}`],
  ]

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href="/trips" className="text-footnote text-link hover:underline">
          ← Truck trips
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-title-1">
            {formatRegistration(trip.registration)} · {formatDate(trip.tripDate)}
          </h1>
          {trip.isDeleted && <Badge variant="destructive">Deleted</Badge>}
        </div>
      </div>

      {trip.isDeleted && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-callout">
          Deleted {formatDateTime(trip.deletedAt)}. Reason: {trip.deletedReason}
        </p>
      )}

      <dl className="divide-y rounded-xl border bg-card">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 px-4 py-3 text-callout">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="min-w-0 break-words">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-3">
        {edit.allowed && (
          <Link href={`/trips/${trip.id}/edit`} className={cn(buttonVariants(), "h-11 sm:h-10")}>
            Change trip
          </Link>
        )}
        <TripActions id={trip.id} canDelete={del.allowed} canRestore={restore} />
        {!edit.allowed && !trip.isDeleted && <p className="text-footnote text-muted-foreground">{edit.reason}</p>}
      </div>
      {user.role === "sys_admin" && (
        <Link href={`/admin/audit?model=truck_trip&record=${trip.id}`} className="inline-block text-footnote text-link hover:underline">
          History of this trip
        </Link>
      )}
    </div>
  )
}
