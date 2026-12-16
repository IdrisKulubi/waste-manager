import { rolesForPath } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUS_LABELS, parseSaleParams, saleParamsToQuery } from "@/lib/sales/definitions"
import { loadSaleLinesForExport, loadSalesForExport, type SaleLineExportRow, type SaleListRow } from "@/lib/sales/queries"

/**
 * GET /api/export/sales?format=xlsx|csv[&level=lines]&<same filters as /sales>
 * Sales, or one row per material line (SAL-02). Audited (RPT-04).
 */
export const dynamic = "force-dynamic"

const SALE_COLUMNS: ExportColumn<SaleListRow>[] = [
  { header: "Date", kind: "date", width: 12, value: (r) => r.saleDate },
  { header: "Buyer", width: 24, value: (r) => r.buyerName },
  { header: "Reference no.", width: 16, value: (r) => r.referenceNo },
  { header: "Sold from", width: 18, value: (r) => r.siteName },
  { header: "Materials", kind: "number", width: 10, value: (r) => r.lineCount },
  { header: "Weight (kg)", kind: "kg", width: 13, value: (r) => r.soldKg },
  { header: "Total (KES)", kind: "kg", width: 14, value: (r) => r.totalKes },
  { header: "Payment status", width: 15, value: (r) => PAYMENT_STATUS_LABELS[r.paymentStatus] },
  { header: "Payment method", width: 15, value: (r) => (r.paymentMethod ? PAYMENT_METHOD_LABELS[r.paymentMethod] : null) },
  { header: "Notes", width: 30, value: (r) => r.notes },
  { header: "Recorded by", width: 20, value: (r) => r.createdByName },
]

const LINE_COLUMNS: ExportColumn<SaleLineExportRow>[] = [
  { header: "Date", kind: "date", width: 12, value: (r) => r.saleDate },
  { header: "Buyer", width: 24, value: (r) => r.buyerName },
  { header: "Reference no.", width: 16, value: (r) => r.referenceNo },
  { header: "Sold from", width: 18, value: (r) => r.siteName },
  { header: "Material code", width: 14, value: (r) => r.materialCode },
  { header: "Material", width: 24, value: (r) => r.materialName },
  { header: "Weight (kg)", kind: "kg", width: 13, value: (r) => r.weightKg },
  { header: "Price per kg (KES)", kind: "kg", width: 17, value: (r) => r.priceKesPerKg },
  { header: "Line total (KES)", kind: "kg", width: 16, value: (r) => r.lineTotalKes },
  { header: "Payment status", width: 15, value: (r) => PAYMENT_STATUS_LABELS[r.paymentStatus] },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...rolesForPath("/sales")!)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const lines = sp.get("level") === "lines"
  const params = { ...parseSaleParams(sp), deleted: false, page: 1 }
  const filters = { ...saleParamsToQuery(params), level: lines ? "lines" : "sales" }
  if (lines) {
    const rows = await loadSaleLinesForExport(user, params)
    return exportResponse({ user, model: "sale", fileBase: "sale-lines", title: "Sale lines", format, columns: LINE_COLUMNS, rows, filters })
  }
  const rows = await loadSalesForExport(user, params)
  return exportResponse({ user, model: "sale", fileBase: "sales", title: "Sales", format, columns: SALE_COLUMNS, rows, filters })
}
