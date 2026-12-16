import { rolesForPath } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { INTAKE_SOURCE_LABELS, intakeParamsToQuery, parseIntakeParams } from "@/lib/intake/definitions"
import { loadIntakeForExport, type IntakeListRow } from "@/lib/intake/queries"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"
import { WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"

/** GET /api/export/intake?format=xlsx|csv&<same filters as /intake> (INT-03, RPT-02, RPT-04). */
export const dynamic = "force-dynamic"

const COLUMNS: ExportColumn<IntakeListRow>[] = [
  { header: "Date", kind: "date", width: 12, value: (r) => r.intakeDate },
  { header: "Time", width: 8, value: (r) => r.intakeTime.slice(0, 5) },
  { header: "MRF", width: 18, value: (r) => r.siteName },
  { header: "Route", width: 8, value: (r) => r.route },
  { header: "Came on", width: 18, value: (r) => INTAKE_SOURCE_LABELS[r.sourceType] },
  { header: "Truck trip vehicle", width: 16, value: (r) => (r.tripRegistration ? formatRegistration(r.tripRegistration) : null) },
  { header: "Truck trip date", kind: "date", width: 14, value: (r) => r.tripDate },
  { header: "From dumpsite", width: 18, value: (r) => r.originName },
  { header: "Weight (kg)", kind: "kg", width: 13, value: (r) => r.weightKg },
  { header: "Weighed or estimated", width: 20, value: (r) => WEIGHT_METHOD_LABELS[r.weightMethod] },
  { header: "Notes", width: 30, value: (r) => r.notes },
  { header: "Recorded by", width: 20, value: (r) => r.createdByName },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...rolesForPath("/intake")!)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const params = { ...parseIntakeParams(sp), deleted: false, page: 1 }
  const rows = await loadIntakeForExport(user, params)
  return exportResponse({ user, model: "intake_load", fileBase: "mrf-intake", title: "MRF intake", format, columns: COLUMNS, rows, filters: intakeParamsToQuery(params) })
}
