import "server-only"
import { and, eq, type AnyColumn, type SQL } from "drizzle-orm"
import { siteScope } from "@/lib/auth/site-scope"
import type { AppRole } from "@/lib/auth/roles"

/** Any operational table: has the shared columns from `operationalColumns()`. */
export interface OperationalTable {
  siteId: AnyColumn
  isDeleted: AnyColumn
}

/**
 * DQ-04: excludes soft-deleted rows. Every list, total, indicator and export
 * query adds this (Drizzle has no default scopes, so tests check each query path).
 */
export function notDeleted(table: { isDeleted: AnyColumn }): SQL {
  return eq(table.isDeleted, false)
}

/** What a user may see: their site (if site-bound) and, unless asked, no deleted rows. */
export function recordScope(
  user: { role: AppRole; siteId: string | null },
  table: OperationalTable,
  opts: { includeDeleted?: boolean } = {}
): SQL | undefined {
  return and(siteScope(user, table.siteId), opts.includeDeleted ? undefined : notDeleted(table))
}
