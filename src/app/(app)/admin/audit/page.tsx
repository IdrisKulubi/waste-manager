import Link from "next/link"
import { and, asc, desc, eq, gte, lt, sql, type SQL } from "drizzle-orm"
import db from "@/db/drizzle"
import { appUser, auditActionEnum, auditLog } from "@/db/schema"
import { requireRole } from "@/lib/auth/session"
import { formatDateTime } from "@/lib/format"
import { isDateString, nairobiDayRange } from "@/lib/time"

export const metadata = { title: "Audit log – Waste Records" }

const PAGE_SIZE = 50
const ACTIONS = auditActionEnum.enumValues

const ACTION_LABELS: Record<(typeof ACTIONS)[number], string> = {
  create: "Created",
  update: "Changed",
  delete: "Deleted",
  approve: "Approved",
  login: "Signed in",
  login_failed: "Failed sign-in",
  logout: "Signed out",
  password_change: "Changed password",
  password_reset: "Password reset",
  export: "Exported",
  restore: "Restored",
}

type Search = Promise<Record<string, string | string[] | undefined>>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? ""

export default async function AuditPage({ searchParams }: { searchParams: Search }) {
  await requireRole("sys_admin")
  const p = await searchParams
  const userId = one(p.user)
  const action = one(p.action)
  const model = one(p.model)
  const record = one(p.record)
  const from = one(p.from)
  const to = one(p.to)
  const page = Math.max(1, Number.parseInt(one(p.page) || "1", 10) || 1)

  const filters: (SQL | undefined)[] = []
  if (/^[0-9a-f-]{36}$/i.test(userId)) filters.push(eq(auditLog.userId, userId))
  if ((ACTIONS as readonly string[]).includes(action)) filters.push(eq(auditLog.action, action as (typeof ACTIONS)[number]))
  if (model) filters.push(eq(auditLog.model, model))
  if (record) filters.push(eq(auditLog.recordId, record))
  if (isDateString(from)) filters.push(gte(auditLog.at, nairobiDayRange(from).start))
  if (isDateString(to)) filters.push(lt(auditLog.at, nairobiDayRange(to).end))
  const where = and(...filters)

  const [rows, [{ total }], users, models] = await Promise.all([
    db
      .select()
      .from(auditLog)
      .where(where)
      .orderBy(desc(auditLog.at), desc(auditLog.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(auditLog).where(where),
    db.select({ id: appUser.id, fullName: appUser.fullName, username: appUser.username }).from(appUser).orderBy(asc(appUser.fullName)),
    db.selectDistinct({ model: auditLog.model }).from(auditLog).orderBy(asc(auditLog.model)),
  ])

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const pageHref = (n: number) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries({ user: userId, action, model, record, from, to })) if (v) q.set(k, v)
    if (n > 1) q.set("page", String(n))
    const s = q.toString()
    return s ? `?${s}` : "?"
  }

  const control = "h-11 sm:h-10 w-full rounded-md border border-input bg-card px-3 text-callout hover:border-border-strong"

  return (
    <div className="space-y-4">
      <form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_auto]" aria-label="Filter the audit log">
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">User</span>
          <select name="user" defaultValue={userId} className={control}>
            <option value="">Everyone</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.fullName} ({u.username})</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">Action</span>
          <select name="action" defaultValue={action} className={control}>
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>{ACTION_LABELS[a]}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">Record type</span>
          <select name="model" defaultValue={model} className={control}>
            <option value="">All types</option>
            {models.map((m) => (
              <option key={m.model} value={m.model}>{m.model}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">From</span>
          <input type="date" name="from" defaultValue={from} className={control} />
        </label>
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">To</span>
          <input type="date" name="to" defaultValue={to} className={control} />
        </label>
        {record && <input type="hidden" name="record" value={record} />}
        <div className="flex items-end gap-2">
          <button type="submit" className="h-11 sm:h-10 rounded-md bg-primary px-4 text-callout font-medium text-primary-foreground">
            Filter
          </button>
          <Link href="/admin/audit" className="inline-flex h-11 sm:h-10 items-center px-2 text-callout text-link">
            Clear
          </Link>
        </div>
      </form>

      <p className="text-callout text-muted-foreground">
        {total} {total === 1 ? "entry" : "entries"}
        {record ? " for one record" : ""}. Times are Nairobi time.
      </p>

      {rows.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-callout text-muted-foreground">No entries match these filters.</p>
      ) : (
        <ol className="divide-y overflow-hidden rounded-xl border bg-card text-card-foreground">
          {rows.map((r) => (
            <li key={r.id} className="space-y-1 px-4 py-3">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="font-mono text-footnote text-muted-foreground tabular-nums">{formatDateTime(r.at)}</span>
                <span className={r.action === "login_failed" ? "font-medium text-destructive" : "font-medium"}>
                  {ACTION_LABELS[r.action]}
                </span>
                <span className="text-callout">
                  {r.model}
                  {r.recordId ? <span className="text-muted-foreground"> · {r.recordId.slice(0, 8)}</span> : null}
                </span>
                <span className="text-callout text-muted-foreground">by {r.username ?? "unknown"}</span>
                {r.ipAddress && <span className="text-footnote text-muted-foreground">IP {r.ipAddress}</span>}
              </div>
              {r.changes && Object.keys(r.changes).length > 0 && (
                <details className="text-footnote">
                  <summary className="cursor-pointer text-link">Details</summary>
                  <pre className="mt-1 max-h-72 overflow-auto rounded-lg bg-muted p-3 font-mono text-caption whitespace-pre-wrap">
                    {JSON.stringify(r.changes, null, 2)}
                  </pre>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between text-callout">
          {page > 1 ? <Link href={pageHref(page - 1)} className="text-link hover:underline">‹ Newer</Link> : <span />}
          <span className="text-muted-foreground">Page {page} of {pages}</span>
          {page < pages ? <Link href={pageHref(page + 1)} className="text-link hover:underline">Older ›</Link> : <span />}
        </nav>
      )}
    </div>
  )
}
