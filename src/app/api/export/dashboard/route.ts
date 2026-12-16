import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { dashboardFiltersToQuery, monthLabel, parseDashboardParams } from "@/lib/indicators/definitions"
import { monthlySiteSummary, type SiteMonthRow } from "@/lib/indicators/queries"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"

/**
 * GET /api/export/dashboard?format=xlsx|csv&<County dashboard filters>
 * The County dashboard's monthly summary by site (requirements §9.1). Audited (RPT-04), like every export.
 */
export const dynamic = "force-dynamic"

const COLUMNS: ExportColumn<SiteMonthRow>[] = [
  { header: "Month", width: 12, value: (r) => monthLabel(r.month) },
  { header: "Site", width: 22, value: (r) => r.siteName },
  { header: "Received at MRF (kg)", kind: "kg", width: 18, value: (r) => r.receivedKg },
  { header: "Recovered (kg)", kind: "kg", width: 15, value: (r) => r.recoveredKg },
  { header: "Residual rejected (kg)", kind: "kg", width: 19, value: (r) => r.residualKg },
  { header: "Sold (kg)", kind: "kg", width: 12, value: (r) => r.soldKg },
  { header: "Sales revenue (KES)", kind: "kg", width: 18, value: (r) => r.revenueKes },
  { header: "Disposed here (kg)", kind: "kg", width: 17, value: (r) => r.disposedKg },
  { header: "Estimated (kg)", kind: "kg", width: 15, value: (r) => r.estimatedKg },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...rolesForPath("/dashboard")!)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const f = parseDashboardParams(sp)
  if (isSiteBound(user.role)) f.siteId = user.siteId
  const rows = await monthlySiteSummary({ role: user.role, siteId: user.siteId }, f)
  return exportResponse({
    user,
    model: "dashboard_summary",
    fileBase: "monthly-summary-by-site",
    title: "Monthly summary by site",
    format,
    columns: COLUMNS,
    rows,
    filters: { ...dashboardFiltersToQuery(f), from: f.from, to: f.to },
  })
}
