/** Audit types and the before/after diff. No server imports, so it is unit-tested directly. */

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "approve"
  | "login"
  | "login_failed"
  | "logout"
  | "password_change"
  | "password_reset"
  | "export"
  | "restore"

export interface AuditEntry {
  user: { id: string; username: string } | null
  action: AuditAction
  /** Record type: "user", "truck_trip", … */
  model: string
  recordId?: string | number | null
  /** Full rows before and after; only changed fields are stored. */
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
  /** Use instead of before/after for events such as failed logins. */
  changes?: Record<string, unknown> | null
  /** Defaults to the current request's IP. */
  ip?: string | null
}

/** Never written to the audit log. */
const SECRET_FIELDS = new Set(["passwordHash", "password", "password_hash"])
/** Bookkeeping that changes on every write and adds noise. */
const IGNORED_FIELDS = new Set(["updatedAt", "updated_at", "updatedById", "updated_by_id"])

function normalise(value: unknown): unknown {
  return value instanceof Date ? value.toISOString() : value
}

/**
 * Keep only the fields that changed: { before: {...}, after: {...} }.
 * Secrets are replaced by "[changed]" so the log shows that a password changed, never the hash.
 * For a create, `before` is null; for a delete, `after` is null.
 */
export function auditDiff(
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null
): { before: Record<string, unknown> | null; after: Record<string, unknown> | null } {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])
  const b: Record<string, unknown> = {}
  const a: Record<string, unknown> = {}

  for (const key of keys) {
    if (IGNORED_FIELDS.has(key)) continue
    const oldValue = normalise(before?.[key])
    const newValue = normalise(after?.[key])
    if (before && after && JSON.stringify(oldValue) === JSON.stringify(newValue)) continue
    if (SECRET_FIELDS.has(key)) {
      if (before) b[key] = "[hidden]"
      if (after) a[key] = before ? "[changed]" : "[set]"
      continue
    }
    if (before) b[key] = oldValue ?? null
    if (after) a[key] = newValue ?? null
  }

  return { before: before ? b : null, after: after ? a : null }
}
