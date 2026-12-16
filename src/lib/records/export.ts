import "server-only"
import ExcelJS from "exceljs"
import { cellValue, type ExportColumn } from "./csv"

/**
 * .xlsx export (ExcelJS) for RPT-02. Columns, CSV and file names live in ./csv
 * (pure, tested). The route handler audits every export (RPT-04).
 */
export { exportFileName, toCsv, type ExportColumn, type ExportFormat } from "./csv"

export async function toXlsx<Row>(
  columns: ExportColumn<Row>[],
  rows: Row[],
  opts: { sheetName: string; title: string }
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "Taita Taveta Waste Records"
  wb.created = new Date()
  wb.title = opts.title
  const ws = wb.addWorksheet(opts.sheetName.slice(0, 31), { views: [{ state: "frozen", ySplit: 1 }] })
  ws.columns = columns.map((c) => ({
    header: c.header,
    width: c.width ?? Math.max(12, c.header.length + 2),
    style: c.kind === "kg" ? { numFmt: "#,##0.00" } : c.kind === "number" ? { numFmt: "#,##0" } : {},
  }))
  ws.getRow(1).font = { bold: true }
  // Text cells are written as strings, so a leading "=" is never run as a formula.
  for (const row of rows) ws.addRow(columns.map((c) => cellValue(c, row)))
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } }
  return Buffer.from(await wb.xlsx.writeBuffer())
}
