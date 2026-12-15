import { eq, sql, type AnyColumn, type SQL } from "drizzle-orm"
import { isSiteBound, type AppRole } from "./roles"

/**
 * The `where` condition that limits a query to the records a user may see by site
 * (ADM-03, §3.1 "own site"). Every list, total and indicator query in later phases
 * combines it with its own filters:
 *
 *   db.select().from(truckTrip).where(and(siteScope(user, truckTrip.siteId), notDeleted(truckTrip)))
 *
 * - Site-bound roles (MRF supervisor, data clerk): only their site. With no site
 *   assigned they see nothing (fails closed).
 * - Other roles: no site limit (undefined, which `and()` ignores).
 */
export function siteScope(
  user: { role: AppRole; siteId: string | null },
  siteColumn: AnyColumn
): SQL | undefined {
  if (!isSiteBound(user.role)) return undefined
  if (!user.siteId) return sql`false`
  return eq(siteColumn, user.siteId)
}
