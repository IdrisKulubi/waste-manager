import { userForApi } from "@/lib/auth/session"
import { DISABILITY_LABELS, MEMBER_DATA_ROLES, MEMBER_STATUS_LABELS, memberParamsToQuery, parseMemberParams, SEX_LABELS } from "@/lib/members/definitions"
import { loadMembersForExport, type MemberListRow } from "@/lib/members/queries"
import { exportResponse, type ExportColumn } from "@/lib/records/export"
import { readEnum } from "@/lib/records/list-params"

/**
 * GET /api/export/members?format=xlsx|csv&<filters as /members>. Member personal data:
 * cooperative and system administrators only (§10.2, §12.3). Audited.
 */
export const dynamic = "force-dynamic"

const COLUMNS: ExportColumn<MemberListRow>[] = [
  { header: "Member no.", width: 11, value: (r) => r.memberNo },
  { header: "Full name", width: 26, value: (r) => r.fullName },
  { header: "National ID", width: 14, value: (r) => r.nationalId },
  { header: "Phone", width: 15, value: (r) => r.phone },
  { header: "Sex", width: 10, value: (r) => SEX_LABELS[r.sex] },
  { header: "Age band", width: 10, value: (r) => r.ageBand },
  { header: "Difficulty (disability)", width: 20, value: (r) => DISABILITY_LABELS[r.disability] },
  { header: "Sub-county", width: 16, value: (r) => r.subCountyName },
  { header: "Main site", width: 16, value: (r) => r.mainSiteName },
  { header: "Materials (codes)", width: 20, value: (r) => r.materialCodes },
  { header: "Date joined", kind: "date", width: 12, value: (r) => r.dateJoined },
  { header: "Status", width: 10, value: (r) => MEMBER_STATUS_LABELS[r.status] },
  { header: "Consent given", width: 12, value: (r) => (r.consentGiven ? "Yes" : "No") },
  { header: "Consent date", kind: "date", width: 12, value: (r) => r.consentDate },
  { header: "Notes", width: 30, value: (r) => r.notes },
]

export async function GET(request: Request) {
  const { user, response } = await userForApi(...MEMBER_DATA_ROLES)
  if (!user) return response
  const sp = new URL(request.url).searchParams
  const format = readEnum(sp, "format", ["xlsx", "csv"] as const) ?? "xlsx"
  const params = { ...parseMemberParams(sp), page: 1 }
  const rows = await loadMembersForExport(params)
  return exportResponse({ user, model: "member", fileBase: "members", title: "Members", format, columns: COLUMNS, rows, filters: memberParamsToQuery(params) })
}
