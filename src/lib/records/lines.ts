/**
 * Records with one row per material (sorting, sales). The form posts parallel
 * arrays (lineMaterial[], lineKg[], …); these helpers turn them into rows and
 * back, and map Zod issues to "lines.2.weightKg" keys. Pure module.
 */
import type { z } from "zod"

/** Read parallel arrays into rows; rows where every field is blank are dropped. */
export function readLines<K extends string>(formData: FormData, fields: Record<K, string>): Record<K, string>[] {
  const keys = Object.keys(fields) as K[]
  const columns = keys.map((k) => formData.getAll(fields[k]).map((v) => String(v)))
  const n = Math.max(0, ...columns.map((c) => c.length))
  const rows: Record<K, string>[] = []
  for (let i = 0; i < n; i++) {
    const row = Object.fromEntries(keys.map((k, j) => [k, (columns[j]![i] ?? "").trim()])) as Record<K, string>
    if (keys.some((k) => row[k] !== "")) rows.push(row)
  }
  return rows
}

/** Zod issues → { "saleDate": "...", "lines.0.weightKg": "...", "lines": "..." }; first message per key. */
export function issuesToErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "form"
    if (!out[key]) out[key] = issue.message
  }
  return out
}

/** Index of the first row that repeats an earlier row's material, for "one line per material". */
export function repeatedMaterials(lines: { materialId: string }[]): number[] {
  const seen = new Set<string>()
  const repeats: number[] = []
  lines.forEach((l, i) => {
    if (!l.materialId) return
    if (seen.has(l.materialId)) repeats.push(i)
    seen.add(l.materialId)
  })
  return repeats
}
