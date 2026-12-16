import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm"
import db from "@/db/drizzle"
import { appUser, site } from "@/db/schema"
import { APP_ROLES, isAppRole, ROLE_LABELS } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { loadSiteOptions } from "@/lib/reference/queries"
import { UsersList } from "./users-list"

export const metadata = { title: "Users – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""
}

export default async function UsersPage({ searchParams }: { searchParams: Search }) {
  const admin = await requireRole("sys_admin")
  const params = await searchParams
  const q = one(params.q)
  const role = one(params.role)
  const status = one(params.status)

  const filters: (SQL | undefined)[] = []
  if (q) {
    const pattern = `%${q.replace(/[%_\\]/g, "\\$&")}%`
    filters.push(or(ilike(appUser.username, pattern), ilike(appUser.fullName, pattern), ilike(appUser.phone, pattern)))
  }
  if (isAppRole(role)) filters.push(eq(appUser.role, role))
  if (status === "active") filters.push(eq(appUser.isActive, true))
  if (status === "inactive") filters.push(eq(appUser.isActive, false))

  const users = await db
    .select({
      id: appUser.id,
      username: appUser.username,
      fullName: appUser.fullName,
      phone: appUser.phone,
      email: appUser.email,
      role: appUser.role,
      siteId: appUser.siteId,
      siteName: site.name,
      isActive: appUser.isActive,
      mustChangePassword: appUser.mustChangePassword,
      lockedUntil: appUser.lockedUntil,
      lastLogin: appUser.lastLogin,
    })
    .from(appUser)
    .leftJoin(site, eq(site.id, appUser.siteId))
    .where(and(...filters))
    .orderBy(asc(appUser.fullName))

  const siteOptions = await loadSiteOptions()

  return (
    <div className="space-y-4">
      <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
        <label className="sr-only" htmlFor="q">Search</label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search name, username or phone"
          className="h-11 sm:h-10 rounded-md border border-input bg-card px-3 text-callout hover:border-border-strong outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        />
        <label className="sr-only" htmlFor="role">Role</label>
        <select id="role" name="role" defaultValue={role} className="h-11 sm:h-10 rounded-md border border-input bg-card px-3 text-callout hover:border-border-strong">
          <option value="">All roles</option>
          {APP_ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={status} className="h-11 sm:h-10 rounded-md border border-input bg-card px-3 text-callout hover:border-border-strong">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
        <button type="submit" className="h-11 sm:h-10 rounded-md border border-input bg-secondary px-4 text-callout font-medium text-secondary-foreground hover:bg-secondary/80">
          Filter
        </button>
      </form>

      <UsersList users={users} currentUserId={admin.id} siteOptions={siteOptions} />
    </div>
  )
}
