import Link from "next/link"
import { notFound } from "next/navigation"
import { eq } from "drizzle-orm"
import db from "@/db/drizzle"
import { appUser } from "@/db/schema"
import { updateUser } from "@/lib/actions/users"
import { ROLE_LABELS } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDateTime } from "@/lib/format"
import { AccountActions } from "../account-actions"
import { UserForm } from "../user-form"
import { UserStatusBadge } from "../user-status-badge"

export const metadata = { title: "Edit user – Waste Records" }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireRole("sys_admin")
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const [user] = await db.select().from(appUser).where(eq(appUser.id, id)).limit(1)
  if (!user) notFound()

  const locked = user.lockedUntil !== null && user.lockedUntil > new Date()

  return (
    <div className="max-w-xl space-y-4">
      <header className="space-y-1">
        <Link href="/admin/users" className="text-callout text-primary underline-offset-4 hover:underline">
          ‹ All users
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-title-2">{user.fullName}</h2>
          <UserStatusBadge isActive={user.isActive} locked={locked} mustChangePassword={user.mustChangePassword} />
        </div>
        <p className="text-footnote text-muted-foreground">
          {ROLE_LABELS[user.role]} · Last sign-in: {user.lastLogin ? formatDateTime(user.lastLogin) : "never"}
          {locked && user.lockedUntil ? ` · Locked until ${formatDateTime(user.lockedUntil)}` : ""}
        </p>
      </header>

      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <UserForm
          action={updateUser.bind(null, user.id)}
          mode="edit"
          defaults={{
            username: user.username,
            fullName: user.fullName,
            phone: user.phone ?? "",
            email: user.email ?? "",
            role: user.role,
          }}
        />
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-5 text-card-foreground">
        <h3 className="text-title-3">Account</h3>
        <AccountActions userId={user.id} isActive={user.isActive} locked={locked} isSelf={user.id === admin.id} />
      </section>

      <Link
        href={`/admin/audit?record=${user.id}&model=user`}
        className="inline-block text-callout text-primary underline-offset-4 hover:underline"
      >
        See this user’s history in the audit log
      </Link>
    </div>
  )
}
