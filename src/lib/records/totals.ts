import "server-only"
import { count, sql, sum, type AnyColumn } from "drizzle-orm"

/** count, total kg, weighed kg, estimated kg (RPT-03) for any operational table. */
export function weightTotalsColumns(t: { weightKg: AnyColumn; weightMethod: AnyColumn }) {
  return {
    count: count(),
    kg: sum(t.weightKg),
    weighedKg: sql<string>`coalesce(sum(${t.weightKg}) filter (where ${t.weightMethod} = 'weighed'), 0)`,
    estimatedKg: sql<string>`coalesce(sum(${t.weightKg}) filter (where ${t.weightMethod} = 'estimated'), 0)`,
  }
}

export function normaliseTotals(row: { count: number; kg: string | null; weighedKg: string; estimatedKg: string } | undefined) {
  return {
    count: row?.count ?? 0,
    kg: row?.kg ?? "0",
    weighedKg: row?.weighedKg ?? "0",
    estimatedKg: row?.estimatedKg ?? "0",
  }
}
