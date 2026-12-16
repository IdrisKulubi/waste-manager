import "server-only"
import { cache } from "react"
import { eq } from "drizzle-orm"
import { forbidden, redirect } from "next/navigation"
import { auth } from "@/auth"
import db from "@/db/drizzle"
import { appUser } from "@/db/schema"
import type { AppRole } from "./roles"

/**
 * The signed-in user, read fresh from the database (ADM-04, §12.1 item 4).
 * Use in every server component, server action and route handler — never trust
 * the JWT alone for role or active status.
 */
export interface CurrentUser {
  id: string
  username: string
  fullName: string
  email: string | null
  phone: string | null
  role: AppRole
  siteId: string | null
  mustChangePassword: boolean
}

/** Once per request (React cache). Null when signed out, deactivated or deleted. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth()
  const id = session?.user?.id
  // Ids are uuids; anything else is an old token and would make Postgres throw.
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null

  const [row] = await db
    .select({
      id: appUser.id,
      username: appUser.username,
      fullName: appUser.fullName,
      email: appUser.email,
      phone: appUser.phone,
      role: appUser.role,
      isActive: appUser.isActive,
      mustChangePassword: appUser.mustChangePassword,
      siteId: appUser.siteId,
    })
    .from(appUser)
    .where(eq(appUser.id, id))
    .limit(1)

  if (!row || !row.isActive) return null
  return {
    id: row.id,
    username: row.username,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    role: row.role,
    mustChangePassword: row.mustChangePassword,
    // Read fresh on every request, so a site change applies at once (not when the token expires).
    siteId: row.siteId,
  }
})

/**
 * For pages and server actions. Signed out → /login; deactivated → session ended.
 * A pending forced password change → /change-password (ADM-05), unless
 * `allowPasswordChangePending` (only the change-password page itself uses it).
 */
export async function requireUser(opts: { allowPasswordChangePending?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) {
    // Signed in but no longer allowed (deactivated): end the session, or the
    // proxy would send them straight back from /login.
    const session = await auth()
    redirect(session?.user?.id ? "/api/session/end" : "/login")
  }
  if (user.mustChangePassword && !opts.allowPasswordChangePending) redirect("/change-password")
  return user
}

/** Like requireUser, and answers 403 when the role is not one of `roles`. */
export async function requireRole(...roles: AppRole[]): Promise<CurrentUser> {
  const user = await requireUser()
  if (!roles.includes(user.role)) forbidden()
  return user
}

/** For route handlers: a Response to return when not allowed, or the user. */
export async function userForApi(
  ...roles: AppRole[]
): Promise<{ user: CurrentUser; response: null } | { user: null; response: Response }> {
  const user = await getCurrentUser()
  if (!user) return { user: null, response: Response.json({ error: "Not signed in" }, { status: 401 }) }
  if (user.mustChangePassword) {
    return { user: null, response: Response.json({ error: "Password change required" }, { status: 403 }) }
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    return { user: null, response: Response.json({ error: "Forbidden" }, { status: 403 }) }
  }
  return { user, response: null }
}

export { siteScope } from "./site-scope"
