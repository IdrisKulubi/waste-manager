import { describe, expect, it } from "vitest"
import { auditDiff } from "@/lib/audit-shared"

describe("audit before/after (ADM-07)", () => {
  const before = {
    id: "u1",
    username: "clerk1",
    fullName: "Jane Mwangi",
    role: "data_clerk",
    phone: null,
    passwordHash: "$2b$12$old",
    updatedAt: new Date("2027-01-01T00:00:00Z"),
  }

  it("records only the fields that changed, with before and after values", () => {
    const after = { ...before, fullName: "Jane Wanjiku", role: "mrf_supervisor", updatedAt: new Date() }
    expect(auditDiff(before, after)).toEqual({
      before: { fullName: "Jane Mwangi", role: "data_clerk" },
      after: { fullName: "Jane Wanjiku", role: "mrf_supervisor" },
    })
  })

  it("never writes a password hash, only that it changed", () => {
    const after = { ...before, passwordHash: "$2b$12$new" }
    const diff = auditDiff(before, after)
    expect(JSON.stringify(diff)).not.toContain("$2b$")
    expect(diff.after).toEqual({ passwordHash: "[changed]" })
  })

  it("keeps the full row for a create and a delete", () => {
    expect(auditDiff(null, { username: "clerk1" })).toEqual({ before: null, after: { username: "clerk1" } })
    expect(auditDiff({ username: "clerk1" }, null)).toEqual({ before: { username: "clerk1" }, after: null })
  })

  it("stores dates as ISO strings", () => {
    const d = new Date("2027-01-12T05:00:00Z")
    expect(auditDiff({ lockedUntil: null }, { lockedUntil: d }).after).toEqual({ lockedUntil: d.toISOString() })
  })
})
