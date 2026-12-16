import "server-only"
import { eq } from "drizzle-orm"
import db from "@/db/drizzle"
import { site } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import type { CurrentUser } from "@/lib/auth/session"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: string) => UUID_RE.test(v)

/** For site-bound users: their own site (id, name, type); null for everyone else. */
export async function ownSite(user: CurrentUser) {
  if (!isSiteBound(user.role) || !user.siteId) return null
  const [row] = await db.select({ id: site.id, name: site.name, type: site.type }).from(site).where(eq(site.id, user.siteId))
  return row ?? null
}
