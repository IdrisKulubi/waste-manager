import db from "@/db/drizzle"
import { audit } from "@/lib/audit"
import { rolesForPath } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { exportFileName, toCsv, toXlsx, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"
import { WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"
import { LOAD_TYPE_LABELS, parseTripParams, tripParamsToQuery } from "@/lib/trips/definitions"
import { loadTripsForExport, type TripRow } from "@/lib/trips/queries"

/**
 * GET /api/export/trips?format=xlsx|csv&<same filters as /trips>
 * Exactly the rows of the filtered list, never deleted ones (RPT-02); audited (RPT-04).
 */
export const dynamic = "force-dynamic"

const COLUMNS: ExportColumn<TripRow>[] = [
  { header: "Date", kind: "date", width: 12, value: (r) => r.tripDate },
  { header: "Arrival time", width: 12, value: (r) => r.arrivalTime.slice(0, 5) },
  { header: "Vehicle", width: 14, value: (r) => formatRegistration(r.registration) },
  { header: "Driver", width: 20, value: (r) => r.driverName },
  { header: "Sub-county", width: 16, value: (r) => r.subCountyName },
  { header: "Ward", width: 16, value: (r) => r.wardName },
  { header: "Destination", width: 20, value: (r) => r.siteName },
  { header: "Load type", width: 18, value: (r) => LOAD_TYPE_LABELS[r.loadType] },
  { header: "Weight (kg)", kind: "kg", width: 13, value: (r) => r.weightKg },
  { header: "Weighed or estimated", width: 20, value: (r) => WEIGHT_METHOD_LABELS[r.weightMethod] },
  { header: "Notes", width: 30, value: (r) => r.notes },
  { header: "Recorded by", width: 20, value: (r) => r.createdByName },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...rolesForPath("/trips")!)
  if (!user) return response

  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const params = { ...parseTripParams(sp), deleted: false, page: 1 }
  const rows = await loadTripsForExport(user, params)

  await db.transaction(async (tx) => {
    await audit(tx, {
      user,
      action: "export",
      model: "truck_trip",
      changes: { format, rows: rows.length, filters: tripParamsToQuery(params) },
    })
  })

  const name = exportFileName("truck-trips", params.from, params.to, format)
  const headers = {
    "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "no-store",
  }
  if (format === "csv") {
    return new Response(toCsv(COLUMNS, rows), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } })
  }
  const body = await toXlsx(COLUMNS, rows, { sheetName: "Truck trips", title: "Truck trips" })
  return new Response(new Uint8Array(body), {
    headers: { ...headers, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  })
}
