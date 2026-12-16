import { rolesForPath } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"
import { WEIGHT_METHOD_LABELS } from "@/lib/records/rules"
import { parseSortingParams, sortingParamsToQuery } from "@/lib/sorting/definitions"
import {
  loadSortingForExport,
  loadSortingLinesForExport,
  type SortingBatchListRow,
  type SortingLineExportRow,
} from "@/lib/sorting/queries"

/**
 * GET /api/export/sorting?format=xlsx|csv[&level=lines]&<same filters as /sorting>
 * Batches, or one row per material line for analysis (SRT-02). Audited (RPT-04).
 */
export const dynamic = "force-dynamic"

const BATCH_COLUMNS: ExportColumn<SortingBatchListRow>[] = [
  { header: "Date", kind: "date", width: 12, value: (r) => r.sortDate },
  { header: "MRF", width: 18, value: (r) => r.siteName },
  { header: "Materials", kind: "number", width: 10, value: (r) => r.lineCount },
  { header: "Recovered (kg)", kind: "kg", width: 15, value: (r) => r.recoveredKg },
  { header: "Residual (kg)", kind: "kg", width: 14, value: (r) => r.residualKg },
  { header: "Residual weighed or estimated", width: 24, value: (r) => (r.residualMethod ? WEIGHT_METHOD_LABELS[r.residualMethod] : null) },
  { header: "Intake date", kind: "date", width: 12, value: (r) => r.intakeDate },
  { header: "Intake route", width: 12, value: (r) => r.intakeRoute },
  { header: "Notes", width: 30, value: (r) => r.notes },
  { header: "Recorded by", width: 20, value: (r) => r.createdByName },
  { header: "Batch ID", width: 38, value: (r) => r.id },
]

const LINE_COLUMNS: ExportColumn<SortingLineExportRow>[] = [
  { header: "Date", kind: "date", width: 12, value: (r) => r.sortDate },
  { header: "MRF", width: 18, value: (r) => r.siteName },
  { header: "Material code", width: 14, value: (r) => r.materialCode },
  { header: "Material", width: 24, value: (r) => r.materialName },
  { header: "Weight (kg)", kind: "kg", width: 13, value: (r) => r.weightKg },
  { header: "Weighed or estimated", width: 20, value: (r) => WEIGHT_METHOD_LABELS[r.weightMethod] },
  { header: "Batch ID", width: 38, value: (r) => r.batchId },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...rolesForPath("/sorting")!)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const lines = sp.get("level") === "lines"
  const params = { ...parseSortingParams(sp), deleted: false, page: 1 }
  const filters = { ...sortingParamsToQuery(params), level: lines ? "lines" : "batches" }
  if (lines) {
    const rows = await loadSortingLinesForExport(user, params)
    return exportResponse({ user, model: "sorting_batch", fileBase: "sorting-lines", title: "Sorting lines", format, columns: LINE_COLUMNS, rows, filters })
  }
  const rows = await loadSortingForExport(user, params)
  return exportResponse({ user, model: "sorting_batch", fileBase: "sorting-batches", title: "Sorting batches", format, columns: BATCH_COLUMNS, rows, filters })
}
