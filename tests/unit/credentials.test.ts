import { describe, expect, it } from "vitest"
import {
  decideLogin,
  generateTemporaryPassword,
  LOCKOUT_MINUTES,
  MAX_FAILED_LOGINS,
  normalizePhone,
  parseLoginIdentifier,
  passwordProblems,
  type LoginState,
} from "@/lib/auth/credentials"

describe("login identifiers (ADM-01)", () => {
  it("normalises Kenyan phone numbers to E.164", () => {
    for (const input of ["0712345678", "0712 345 678", "712345678", "254712345678", "+254 712 345 678"]) {
      expect(normalizePhone(input)).toBe("+254712345678")
    }
    expect(normalizePhone("0110123456")).toBe("+254110123456")
    expect(normalizePhone("12345")).toBeNull()
  })

  it("tells a phone number from a username", () => {
    expect(parseLoginIdentifier("0712345678")).toEqual({ kind: "phone", phone: "+254712345678" })
    expect(parseLoginIdentifier("  Clerk1 ")).toEqual({ kind: "username", username: "clerk1" })
    expect(parseLoginIdentifier("")).toBeNull()
    expect(parseLoginIdentifier("a")).toBeNull()
    expect(parseLoginIdentifier("bad name!")).toBeNull()
  })
})

describe("passwords (§12.1 item 2)", () => {
  it("requires 8+ characters with letters and numbers", () => {
    expect(passwordProblems("short1")).not.toEqual([])
    expect(passwordProblems("lettersonly")).not.toEqual([])
    expect(passwordProblems("12345678")).not.toEqual([])
    expect(passwordProblems("mango2027")).toEqual([])
  })

  it("rejects the username and the current password", () => {
    expect(passwordProblems("clerk1-2027", { username: "clerk1" })).not.toEqual([])
    expect(passwordProblems("mango2027", { currentPassword: "mango2027" })).not.toEqual([])
  })

  it("makes readable temporary passwords that pass the rules", () => {
    const pw = generateTemporaryPassword()
    expect(pw).toMatch(/^[a-km-np-z]{4}[2-9]-[a-km-np-z]{4}[2-9]$/)
    expect(passwordProblems(pw)).toEqual([])
    expect(generateTemporaryPassword()).not.toBe(pw)
  })
})

describe("lockout (ADM-09)", () => {
  const now = new Date("2027-01-12T08:00:00Z")
  const fresh: LoginState = { isActive: true, failedLoginCount: 0, lockedUntil: null }

  /** Apply a decision's update to the state, as authorize() does in the database. */
  function apply(state: LoginState, passwordOk: boolean, at = now) {
    const d = decideLogin(state, passwordOk, at)
    const next = d.update ? { ...state, ...d.update } : state
    return { d, next }
  }

  it("locks on the 5th wrong password and refuses the 6th attempt, even with the right password", () => {
    let state = fresh
    for (let i = 1; i < MAX_FAILED_LOGINS; i++) {
      const { d, next } = apply(state, false)
      expect(d).toMatchObject({ outcome: "bad_password", nowLocked: false })
      state = next
    }
    const fifth = apply(state, false)
    expect(fifth.d).toMatchObject({ outcome: "bad_password", nowLocked: true })
    expect(fifth.next.lockedUntil?.getTime()).toBe(now.getTime() + LOCKOUT_MINUTES * 60_000)

    const sixth = decideLogin(fifth.next, true, new Date(now.getTime() + 60_000))
    expect(sixth.outcome).toBe("locked")
  })

  it("lets the person in again once the 15 minutes have passed", () => {
    const locked: LoginState = { isActive: true, failedLoginCount: 0, lockedUntil: new Date(now.getTime() + 15 * 60_000) }
    const later = new Date(now.getTime() + 15 * 60_000 + 1)
    expect(decideLogin(locked, true, later).outcome).toBe("success")
  })

  it("resets the counter after a successful login", () => {
    const d = decideLogin({ isActive: true, failedLoginCount: 3, lockedUntil: null }, true, now)
    expect(d).toMatchObject({ outcome: "success", update: { failedLoginCount: 0, lockedUntil: null } })
  })

  it("never lets a deactivated user in, even with the right password", () => {
    expect(decideLogin({ ...fresh, isActive: false }, true, now).outcome).toBe("inactive")
  })
})
