import Link from "next/link"
import { notFound } from "next/navigation"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { canEditRecord, RECORDING_ROLES } from "@/lib/records/rules"
import { loadTrip, loadTripFormOptions } from "@/lib/trips/queries"
import { todayNairobi } from "@/lib/time"
import { TripForm } from "../../trip-form"

export const metadata = { title: "Change truck trip – Waste Records" }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditTripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireRole(...RECORDING_ROLES)
  if (!UUID_RE.test(id)) notFound()
  const trip = await loadTrip(user, id)
  if (!trip) notFound()
  const decision = canEditRecord(user, trip)
  const options = await loadTripFormOptions({ vehicleId: trip.vehicleId, siteId: trip.siteId })

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-1">
        <Link href={`/trips/${id}`} className="text-footnote text-link hover:underline">
          ← Trip details
        </Link>
        <h1 className="text-title-1">Change truck trip</h1>
      </div>
      {!decision.allowed ? (
        <p className="rounded-md border p-4 text-callout">{decision.reason}</p>
      ) : (
        <TripForm
          mode="edit"
          tripId={id}
          defaults={{
            tripDate: trip.tripDate,
            arrivalTime: trip.arrivalTime.slice(0, 5),
            vehicleId: trip.vehicleId,
            driverName: trip.driverName ?? "",
            originSubCountyId: trip.originSubCountyId,
            originWardId: trip.originWardId ?? "",
            siteId: trip.siteId,
            loadType: trip.loadType,
            weightKg: trip.weightKg,
            weightMethod: trip.weightMethod,
            notes: trip.notes ?? "",
          }}
          options={options}
          fixedSiteName={isSiteBound(user.role) ? trip.siteName : null}
          needsReason={decision.needsReason}
          today={todayNairobi()}
        />
      )}
    </div>
  )
}
