/** `npx tsx e2e/uat/member-sheet.ts <RUN> <out.xlsx>`: the AT-12 import file (3 good rows, 2 bad). */
import ExcelJS from "exceljs"
import { IMPORT_COLUMNS } from "../../src/lib/members/definitions"

const [run, out] = process.argv.slice(2)
const wb = new ExcelJS.Workbook()
const ws = wb.addWorksheet("Members")
ws.addRow(IMPORT_COLUMNS.map((c) => c.header))
const row = (name: string, id: string, sex: string, joined: string) =>
  ws.addRow([name, id, "", sex, "25-34", "No difficulty", "Voi", "MRF", "PET, HDPE", joined, "Active", "Yes", joined, "UAT dry run"])
row(`UAT ${run} Good One`, `UAT${run}1`, "Female", "01/11/2026")
row(`UAT ${run} Good Two`, `UAT${run}2`, "Male", "02/11/2026")
row(`UAT ${run} Bad Sex`, `UAT${run}3`, "Unknown", "03/11/2026") // bad: sex
row(`UAT ${run} Good Three`, `UAT${run}4`, "Female", "04/11/2026")
row(`UAT ${run} Bad Date`, `UAT${run}5`, "Male", "31/02/2026") // bad: date
await wb.xlsx.writeFile(out)
