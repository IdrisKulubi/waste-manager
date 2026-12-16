/**
 * Generic export columns and CSV (RPT-02): readable headers, DD/MM/YYYY dates,
 * weights as numbers. Pure module (tested); the .xlsx writer is in export.ts.
 */
import { formatDate } from "@/lib/format"

export interface ExportColumn<Row> {
  header: string
  /** Column width in characters (Excel only). */
  width?: number
  kind?: "text" | "date" | "kg" | "number"
  value: (row: Row) => string | number | null
}

export type ExportFormat = "xlsx" | "csv"

export function cellValue<Row>(col: ExportColumn<Row>, row: Row): string | number | null {
  const v = col.value(row)
  if (v === null || v === undefined || v === "") return null
  if (col.kind === "date") return formatDate(String(v))
  if (col.kind === "kg" || col.kind === "number") return typeof v === "number" ? v : Number(v)
  return v
}

/** RFC 4180 CSV with a UTF-8 BOM so Excel opens accents and "–" correctly. */
export function toCsv<Row>(columns: ExportColumn<Row>[], rows: Row[]): string {
  const esc = (v: string | number | null) => {
    if (v === null) return ""
    let s = String(v)
    // Stop spreadsheet formula injection from user-typed text (=, +, -, @ at the start).
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [columns.map((c) => esc(c.header)).join(",")]
  for (const row of rows) lines.push(columns.map((c) => esc(cellValue(c, row))).join(","))
  return "﻿" + lines.join("\r\n") + "\r\n"
}

/** "truck-trips_2026-12-01_to_2026-12-16.xlsx" */
export function exportFileName(base: string, from: string | null, to: string | null, format: ExportFormat): string {
  const range = from || to ? `_${from ?? "start"}_to_${to ?? "today"}` : ""
  return `${base}${range}.${format}`
}
