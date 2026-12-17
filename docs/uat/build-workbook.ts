/** `npx tsx docs/uat/build-workbook.ts` → docs/uat/UAT-round-1.xlsx (scenario sheet + defect log). */
import ExcelJS from "exceljs"
import { SCENARIOS, SEVERITIES } from "./scenarios"

const wb = new ExcelJS.Workbook()
wb.creator = "Taita Taveta Waste Records"
const head = (ws: ExcelJS.Worksheet) => {
  const r = ws.getRow(1)
  r.font = { bold: true, color: { argb: "FFFFFFFF" } }
  r.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } }
  r.alignment = { vertical: "middle", wrapText: true }
  ws.views = [{ state: "frozen", ySplit: 1 }]
}
const list = (ws: ExcelJS.Worksheet, col: string, values: string[], rows: number) => {
  for (let i = 2; i <= rows; i++) ws.getCell(`${col}${i}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${values.join(",")}"`] }
}

const s = wb.addWorksheet("Scenarios")
s.columns = [
  { header: "ID", width: 8 },
  { header: "Scenario", width: 30 },
  { header: "Sign in as", width: 22 },
  { header: "Steps", width: 60 },
  { header: "Expected result", width: 40 },
  { header: "Result (Pass / Fail / N/A)", width: 13 },
  { header: "Tester", width: 14 },
  { header: "Date", width: 11 },
  { header: "Defect IDs", width: 11 },
  { header: "Comments", width: 34 },
]
for (const sc of SCENARIOS) {
  const row = s.addRow([sc.id, sc.title, sc.account, sc.steps.map((t, i) => `${i + 1}. ${t}`).join("\n"), sc.expected, sc.note ? "N/A" : "", "", "", "", sc.note ?? ""])
  row.alignment = { vertical: "top", wrapText: true }
}
head(s)
list(s, "F", ["Pass", "Fail", "N/A"], SCENARIOS.length + 1)

const d = wb.addWorksheet("Defects")
d.columns = [
  { header: "Defect ID", width: 9 },
  { header: "Date", width: 11 },
  { header: "Reported by", width: 14 },
  { header: "Scenario (AT-xx)", width: 10 },
  { header: "Page / form", width: 16 },
  { header: "What I did", width: 40 },
  { header: "What I expected", width: 30 },
  { header: "What happened", width: 30 },
  { header: "Phone or computer + browser", width: 18 },
  { header: "Screenshot (file name)", width: 16 },
  { header: "Type (Defect / Change request)", width: 15 },
  { header: "Severity", width: 10 },
  { header: "Status", width: 11 },
  { header: "Developer notes", width: 30 },
  { header: "Fixed in / retest date", width: 14 },
]
for (let i = 1; i <= 60; i++) d.addRow([`D-${String(i).padStart(3, "0")}`]).alignment = { vertical: "top", wrapText: true }
head(d)
list(d, "K", ["Defect", "Change request"], 61)
list(d, "L", SEVERITIES.map((x) => x[0]), 61)
list(d, "M", ["Open", "Fixing", "Fixed - retest", "Closed", "Not a defect"], 61)

const k = wb.addWorksheet("Severity")
k.columns = [{ header: "Severity", width: 10 }, { header: "Meaning", width: 55 }, { header: "Allowed open at handover", width: 24 }]
for (const r of SEVERITIES) k.addRow([...r])
k.addRow([])
k.addRow(["Change request", "A request for new or different behaviour. Logged, decided separately (approved, rejected or later); not fixed under UAT.", ""]).alignment = { wrapText: true }
head(k)

await wb.xlsx.writeFile("docs/uat/UAT-round-1.xlsx")
console.log("Wrote docs/uat/UAT-round-1.xlsx")
