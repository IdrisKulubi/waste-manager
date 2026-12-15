import Link from "next/link"
import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm"
import { PlusIcon } from "@phosphor-icons/react/ssr"
import db from "@/db/drizzle"
import { appUser } from "@/db/schema"
import { APP_ROLES, isAppRole, ROLE_LABELS } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDateTime } from "@/lib/format"
import { UserStatusBadge } from "./user-status-badge"

export const metadata = { title: "Users – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

function one(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? ""
}

export default async function UsersPage({ searchParams }: { searchParams: Search }) {
  await requireRole("sys_admin")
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
      role: appUser.role,
      isActive: appUser.isActive,
      mustChangePassword: appUser.mustChangePassword,
      lockedUntil: appUser.lockedUntil,
      lastLogin: appUser.lastLogin,
    })
    .from(appUser)
    .where(and(...filters))
    .orderBy(asc(appUser.fullName))

  const now = new Date()

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-callout text-muted-foreground">
          {users.length} {users.length === 1 ? "user" : "users"}
        </p>
        <Link
          href="/admin/users/new"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-callout font-semibold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/40"
        >
          <PlusIcon className="size-5" aria-hidden /> Add user
        </Link>
      </div>

      <form className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]" role="search">
        <label className="sr-only" htmlFor="q">Search</label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search name, username or phone"
          className="h-11 rounded-xl border border-input bg-background px-3 text-callout outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        />
        <label className="sr-only" htmlFor="role">Role</label>
        <select id="role" name="role" defaultValue={role} className="h-11 rounded-xl border border-input bg-background px-3 text-callout">
          <option value="">All roles</option>
          {APP_ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="status">Status</label>
        <select id="status" name="status" defaultValue={status} className="h-11 rounded-xl border border-input bg-background px-3 text-callout">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="inactive">Deactivated</option>
        </select>
        <button type="submit" className="h-11 rounded-xl border border-input bg-secondary px-4 text-callout font-medium text-secondary-foreground hover:bg-secondary/80">
          Filter
        </button>
      </form>

      {users.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-callout text-muted-foreground">
          No users match these filters.
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card text-card-foreground">
          {users.map((u) => (
            <li key={u.id}>
              <Link
                href={`/admin/users/${u.id}`}
                className="grid gap-1 px-4 py-3 outline-none hover:bg-accent/40 focus-visible:bg-accent/60 sm:grid-cols-[1.5fr_1fr_1fr_auto] sm:items-center sm:gap-4"
              >
                <span className="min-w-0">
                  <span className="block truncate text-body font-medium">{u.fullName}</span>
                  <span className="block truncate text-footnote text-muted-foreground">
                    {u.username}
                    {u.phone ? ` · ${u.phone}` : ""}
                  </span>
                </span>
                <span className="text-callout">{ROLE_LABELS[u.role]}</span>
                <span className="text-footnote text-muted-foreground">
                  Last sign-in: {u.lastLogin ? formatDateTime(u.lastLogin) : "never"}
                </span>
                <UserStatusBadge
                  isActive={u.isActive}
                  locked={u.lockedUntil !== null && u.lockedUntil > now}
                  mustChangePassword={u.mustChangePassword}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
