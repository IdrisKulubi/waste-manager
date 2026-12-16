import { userForApi } from "@/lib/auth/session"
import { PAYMENT_ROLES, parsePaymentParams, paymentParamsToQuery } from "@/lib/payments/definitions"
import { loadPaymentsForExport, type PaymentListRow } from "@/lib/payments/queries"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"
import { PAYMENT_METHOD_LABELS } from "@/lib/sales/definitions"

/** GET /api/export/payments?format=xlsx|csv&<filters as /payments> (MEM-04). Coop + sys admin only. Audited. */
export const dynamic = "force-dynamic"

const COLUMNS: ExportColumn<PaymentListRow>[] = [
  { header: "Date paid", kind: "date", width: 12, value: (r) => r.paymentDate },
  { header: "Member no.", width: 11, value: (r) => r.memberNo },
  { header: "Member", width: 24, value: (r) => r.memberName },
  { header: "Amount (KES)", kind: "kg", width: 13, value: (r) => r.amountKes },
  { header: "Paid by", width: 10, value: (r) => PAYMENT_METHOD_LABELS[r.method] },
  { header: "Reference", width: 16, value: (r) => r.reference },
  { header: "Period from", kind: "date", width: 12, value: (r) => r.periodStart },
  { header: "Period to", kind: "date", width: 12, value: (r) => r.periodEnd },
  { header: "Notes", width: 30, value: (r) => r.notes },
  { header: "Recorded by", width: 20, value: (r) => r.createdByName },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...PAYMENT_ROLES)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const params = { ...parsePaymentParams(sp), deleted: false, page: 1 }
  const rows = await loadPaymentsForExport(user, params)
  return exportResponse({ user, model: "member_payment", fileBase: "member-payments", title: "Payments to members", format, columns: COLUMNS, rows, filters: paymentParamsToQuery(params) })
}
