import { rolesForPath } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { deliveryParamsToQuery, parseDeliveryParams } from "@/lib/deliveries/definitions"
import { loadDeliveriesForExport, type DeliveryListRow } from "@/lib/deliveries/queries"
import { canSeeMemberNames } from "@/lib/members/definitions"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"
import { WEIGHT_METHOD_LABELS } from "@/lib/records/rules"

/**
 * GET /api/export/deliveries?format=xlsx|csv&<filters as /deliveries> (DEL-03). Member
 * name and number are left out for roles that see aggregates only (§12.3). Audited.
 */
export const dynamic = "force-dynamic"

const MEMBER_COLUMNS: ExportColumn<DeliveryListRow>[] = [
  { header: "Member no.", width: 11, value: (r) => r.memberNo },
  { header: "Member", width: 24, value: (r) => r.memberName },
]

const COLUMNS: ExportColumn<DeliveryListRow>[] = [
  { header: "Material code", width: 13, value: (r) => r.materialCode },
  { header: "Material", width: 22, value: (r) => r.materialName },
  { header: "Site", width: 16, value: (r) => r.siteName },
  { header: "Weight (kg)", kind: "kg", width: 12, value: (r) => r.weightKg },
  { header: "Weighed or estimated", width: 20, value: (r) => WEIGHT_METHOD_LABELS[r.weightMethod] },
  { header: "Rate (KES/kg)", kind: "kg", width: 13, value: (r) => r.rateKesPerKg },
  { header: "Value (KES)", kind: "kg", width: 13, value: (r) => r.valueKes },
  { header: "Notes", width: 30, value: (r) => r.notes },
  { header: "Recorded by", width: 20, value: (r) => r.createdByName },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...rolesForPath("/deliveries")!)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const names = canSeeMemberNames(user.role)
  const params = { ...parseDeliveryParams(sp), deleted: false, page: 1, memberId: names ? parseDeliveryParams(sp).memberId : null }
  const rows = await loadDeliveriesForExport(user, params)
  const columns: ExportColumn<DeliveryListRow>[] = [
    { header: "Date", kind: "date", width: 12, value: (r) => r.deliveryDate },
    ...(names ? MEMBER_COLUMNS : []),
    ...COLUMNS,
  ]
  return exportResponse({ user, model: "member_delivery", fileBase: "member-deliveries", title: "Member deliveries", format, columns, rows, filters: deliveryParamsToQuery(params) })
}
