import "server-only"
import { headers } from "next/headers"
import type { Database } from "@/db/drizzle"
import { auditLog } from "@/db/schema"
import { auditDiff, type AuditAction, type AuditEntry } from "./audit-shared"

export { auditDiff, type AuditAction, type AuditEntry }

/** A Drizzle database or a transaction: anything that can insert. */
type Writer = Pick<Database, "insert">

/**
 * Write one audit entry (ADM-07). Call it with the SAME transaction as the change,
 * so the change and its audit entry are saved together or not at all:
 *
 *   await db.transaction(async (tx) => {
 *     const [after] = await tx.update(...).returning()
 *     await audit(tx, { user, action: "update", model: "user", recordId: id, before, after })
 *   })
 */
export async function audit(tx: Writer, entry: AuditEntry): Promise<void> {
  const changes =
    entry.changes ??
    (entry.before !== undefined || entry.after !== undefined
      ? auditDiff(entry.before ?? null, entry.after ?? null)
      : null)

  await tx.insert(auditLog).values({
    userId: entry.user?.id ?? null,
    username: entry.user?.username ?? null,
    action: entry.action,
    model: entry.model,
    recordId: entry.recordId === undefined || entry.recordId === null ? null : String(entry.recordId),
    changes,
    ipAddress: entry.ip === undefined ? await requestIp() : entry.ip,
  })
}

/** Client IP from the request headers (Vercel sets x-forwarded-for). */
export async function requestIp(): Promise<string | null> {
  try {
    const h = await headers()
    return ipFromHeaders(h)
  } catch {
    return null // outside a request (seed script, tests)
  }
}

export function ipFromHeaders(h: Pick<Headers, "get">): string | null {
  const forwarded = h.get("x-forwarded-for")
  if (forwarded) return forwarded.split(",")[0].trim() || null
  return h.get("x-real-ip")
}
