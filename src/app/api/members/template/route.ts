import ExcelJS from "exceljs"
import { userForApi } from "@/lib/auth/session"
import { AGE_BANDS, DISABILITIES, DISABILITY_LABELS, IMPORT_COLUMNS, MEMBER_DATA_ROLES, MEMBER_STATUS_LABELS, MEMBER_STATUSES, SEX_LABELS, SEXES } from "@/lib/members/definitions"
import { loadMemberRefs } from "@/lib/members/queries"

/** GET /api/members/template: the member import template (MEM-02). Holds no personal data. */
export const dynamic = "force-dynamic"

const ROWS = 1000

export async function GET() {
  const { user, response } = await userForApi(...MEMBER_DATA_ROLES)
  if (!user) return response
  const refs = await loadMemberRefs()

  const wb = new ExcelJS.Workbook()
  wb.creator = "Taita Taveta Waste Records"
  const ws = wb.addWorksheet("Members", { views: [{ state: "frozen", ySplit: 1 }] })
  const lists = wb.addWorksheet("Lists")

  ws.columns = IMPORT_COLUMNS.map((c) => ({
    header: c.header,
    key: c.key,
    width: Math.max(14, c.header.length + 4),
    style: c.key === "dateJoined" || c.key === "consentDate" ? { numFmt: "dd/mm/yyyy" } : c.key === "phone" || c.key === "nationalId" ? { numFmt: "@" } : {},
  }))
  const header = ws.getRow(1)
  header.font = { bold: true }
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFEFEF" } }
  IMPORT_COLUMNS.forEach((c, i) => {
    header.getCell(i + 1).note = `${c.required ? "Required. " : ""}${c.hint}`
  })

  // Lists sheet: allowed values, also used by the drop-downs.
  const columns: [string, string[]][] = [
    ["Sub-counties", refs.subCounties.map((s) => s.label)],
    ["Sites", refs.sites.map((s) => s.label)],
    ["Material code", refs.materials.map((m) => m.code)],
    ["Material", refs.materials.map((m) => m.label)],
    ["Sex", SEXES.map((s) => SEX_LABELS[s])],
    ["Age band", [...AGE_BANDS]],
    ["Difficulty (disability)", DISABILITIES.map((d) => DISABILITY_LABELS[d])],
    ["Status", MEMBER_STATUSES.map((s) => MEMBER_STATUS_LABELS[s])],
    ["Consent given", ["Yes", "No"]],
  ]
  columns.forEach(([title, values], i) => {
    const col = lists.getColumn(i + 1)
    col.width = Math.max(14, title.length + 4, ...values.map((v) => v.length + 2))
    lists.getCell(1, i + 1).value = title
    lists.getCell(1, i + 1).font = { bold: true }
    values.forEach((v, r) => (lists.getCell(r + 2, i + 1).value = v))
  })
  const range = (i: number) => {
    const letter = String.fromCharCode(65 + i)
    return `Lists!$${letter}$2:$${letter}$${Math.max(2, columns[i]![1].length + 1)}`
  }
  const dropdowns: [string, number][] = [
    ["subCounty", 0],
    ["mainSite", 1],
    ["sex", 4],
    ["ageBand", 5],
    ["disability", 6],
    ["status", 7],
    ["consentGiven", 8],
  ]
  for (const [key, listIdx] of dropdowns) {
    const col = IMPORT_COLUMNS.findIndex((c) => c.key === key) + 1
    for (let r = 2; r <= ROWS + 1; r++) {
      ws.getCell(r, col).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [range(listIdx)],
        showErrorMessage: true,
        errorTitle: "Not in the list",
        error: "Choose a value from the drop-down (see the Lists sheet).",
      }
    }
  }

  const body = await wb.xlsx.writeBuffer()
  return new Response(body as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="member-import-template.xlsx"',
      "Cache-Control": "no-store",
    },
  })
}
