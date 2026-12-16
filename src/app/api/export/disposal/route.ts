import { rolesForPath } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { DISPOSAL_SOURCE_LABELS, disposalParamsToQuery, parseDisposalParams } from "@/lib/disposal/definitions"
import { loadDisposalForExport, type DisposalListRow } from "@/lib/disposal/queries"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"
import { WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"

/** GET /api/export/disposal?format=xlsx|csv&<same filters as /disposal> (DSP-02, RPT-02, RPT-04). */
export const dynamic = "force-dynamic"

const COLUMNS: ExportColumn<DisposalListRow>[] = [
  { header: "Date", kind: "date", width: 12, value: (r) => r.disposalDate },
  { header: "Dumpsite", width: 18, value: (r) => r.disposalSiteName },
  { header: "What", width: 18, value: (r) => DISPOSAL_SOURCE_LABELS[r.source] },
  { header: "From site", width: 18, value: (r) => r.siteName },
  { header: "Truck trip vehicle", width: 16, value: (r) => (r.tripRegistration ? formatRegistration(r.tripRegistration) : null) },
  { header: "Truck trip date", kind: "date", width: 14, value: (r) => r.tripDate },
  { header: "Weight (kg)", kind: "kg", width: 13, value: (r) => r.weightKg },
  { header: "Weighed or estimated", width: 20, value: (r) => WEIGHT_METHOD_LABELS[r.weightMethod] },
  { header: "Notes", width: 30, value: (r) => r.notes },
  { header: "Recorded by", width: 20, value: (r) => r.createdByName },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...rolesForPath("/disposal")!)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const params = { ...parseDisposalParams(sp), deleted: false, page: 1 }
  const rows = await loadDisposalForExport(user, params)
  return exportResponse({ user, model: "disposal", fileBase: "disposal", title: "Disposal", format, columns: COLUMNS, rows, filters: disposalParamsToQuery(params) })
}
