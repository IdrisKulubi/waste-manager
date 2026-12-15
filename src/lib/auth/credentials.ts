/**
 * Login rules that do not touch the database: identifiers, passwords, lockout.
 * Pure functions so they are unit-tested (tests/unit/credentials.test.ts).
 */

/* --------------------------- identifiers --------------------------- */

export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Kenyan phone numbers to E.164. Accepts 0712 345 678, 712345678, 254712345678,
 * +254 712 345 678 and 01xx numbers. Other "+" numbers are kept if plausible.
 * Returns null when it is not a phone number.
 */
export function normalizePhone(value: string): string | null {
  const compact = value.trim().replace(/[\s()-]/g, "")
  if (/^\+254[17]\d{8}$/.test(compact)) return compact
  if (/^254[17]\d{8}$/.test(compact)) return `+${compact}`
  if (/^0[17]\d{8}$/.test(compact)) return `+254${compact.slice(1)}`
  if (/^[17]\d{8}$/.test(compact)) return `+254${compact}`
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact
  return null
}

/** What the person typed in the login box: a phone number or a username. */
export function parseLoginIdentifier(
  value: string
): { kind: "phone"; phone: string } | { kind: "username"; username: string } | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (/^[+\d][\d\s()-]*$/.test(trimmed)) {
    const phone = normalizePhone(trimmed)
    return phone ? { kind: "phone", phone } : null
  }
  const username = normalizeUsername(trimmed)
  return USERNAME_RE.test(username) ? { kind: "username", username } : null
}

/* ---------------------------- passwords ---------------------------- */

export const BCRYPT_COST = 12
export const PASSWORD_MIN_LENGTH = 8

/** Problems with a new password, in plain words; empty when it is acceptable (§12.1 item 2). */
export function passwordProblems(
  password: string,
  context: { username?: string; currentPassword?: string } = {}
): string[] {
  const problems: string[] = []
  if (password.length < PASSWORD_MIN_LENGTH) problems.push(`Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  if (password.length > 72) problems.push("Use at most 72 characters.")
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) problems.push("Use both letters and numbers.")
  if (context.username && password.toLowerCase().includes(context.username.toLowerCase())) {
    problems.push("Do not include your username.")
  }
  if (context.currentPassword && password === context.currentPassword) {
    problems.push("Choose a password different from the current one.")
  }
  return problems
}

/** A temporary password the administrator reads out or sends: no look-alike characters. */
export function generateTemporaryPassword(random: (n: number) => Uint8Array = defaultRandom): string {
  const letters = "abcdefghjkmnpqrstuvwxyz"
  const digits = "23456789"
  const bytes = random(10)
  let out = ""
  for (let i = 0; i < 10; i++) {
    const set = i === 4 || i === 9 ? digits : letters
    out += set[bytes[i] % set.length]
    if (i === 4) out += "-"
  }
  return out // e.g. "kmrtp4-hqwze7"
}

function defaultRandom(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n))
}

/* ----------------------------- lockout ----------------------------- */

export const MAX_FAILED_LOGINS = 5
export const LOCKOUT_MINUTES = 15

export interface LoginState {
  isActive: boolean
  failedLoginCount: number
  lockedUntil: Date | null
}

export type LoginDecision =
  | { outcome: "success"; update: { failedLoginCount: 0; lockedUntil: null; lastLogin: Date } }
  | { outcome: "inactive"; update: null }
  | { outcome: "locked"; until: Date; update: null }
  | {
      outcome: "bad_password"
      nowLocked: boolean
      update: { failedLoginCount: number; lockedUntil: Date | null }
    }

/**
 * Decide a login attempt (ADM-09). The 5th wrong password locks the account for
 * 15 minutes; while locked, even the right password is refused. When the lock
 * expires the count starts again from zero.
 */
export function decideLogin(state: LoginState, passwordOk: boolean, now: Date): LoginDecision {
  if (!state.isActive) return { outcome: "inactive", update: null }
  if (state.lockedUntil && state.lockedUntil > now) {
    return { outcome: "locked", until: state.lockedUntil, update: null }
  }
  if (passwordOk) {
    return { outcome: "success", update: { failedLoginCount: 0, lockedUntil: null, lastLogin: now } }
  }
  const lockExpired = state.lockedUntil !== null && state.lockedUntil <= now
  const failures = (lockExpired ? 0 : state.failedLoginCount) + 1
  if (failures >= MAX_FAILED_LOGINS) {
    return {
      outcome: "bad_password",
      nowLocked: true,
      update: { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + LOCKOUT_MINUTES * 60_000) },
    }
  }
  return { outcome: "bad_password", nowLocked: false, update: { failedLoginCount: failures, lockedUntil: null } }
}
