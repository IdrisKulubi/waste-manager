"use server"

import bcrypt from "bcryptjs"
import { and, eq, ne, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { appUser, site, type AppUserRow } from "@/db/schema"
import { audit } from "@/lib/audit"
import { BCRYPT_COST, generateTemporaryPassword } from "@/lib/auth/credentials"
import { requireRole } from "@/lib/auth/session"
import {
  fieldErrorsOf,
  formValues,
  userFieldsSchema,
  type UserFields,
  type UserFormState,
} from "@/lib/users/validation"

/**
 * User management for the system administrator (ADM-02, ADM-03, ADM-05).
 * Every write runs in one transaction with its audit entry (ADM-07).
 */

const FIELDS = ["username", "fullName", "phone", "email", "role", "siteId"] as const

/** Fields safe to show in the audit log (no password hash). */
function auditable(row: AppUserRow): Omit<AppUserRow, "passwordHash"> {
  const rest: Partial<AppUserRow> = { ...row }
  delete rest.passwordHash
  return rest as Omit<AppUserRow, "passwordHash">
}

/** Which unique field (if any) another user already has. */
async function duplicateField(
  fields: Pick<UserFields, "username" | "phone" | "email">,
  exceptId?: string
): Promise<UserFormState["fieldErrors"] | null> {
  const others = exceptId ? ne(appUser.id, exceptId) : undefined
  const checks: Array<[keyof UserFields, ReturnType<typeof sql> | ReturnType<typeof eq>, string]> = [
    ["username", sql`lower(${appUser.username}) = ${fields.username}`, "This username is already used."],
  ]
  if (fields.phone) checks.push(["phone", eq(appUser.phone, fields.phone), "Another user has this phone number."])
  if (fields.email) checks.push(["email", sql`lower(${appUser.email}) = ${fields.email}`, "Another user has this email."])

  for (const [field, condition, message] of checks) {
    const [hit] = await db.select({ id: appUser.id }).from(appUser).where(and(condition, others)).limit(1)
    if (hit) return { [field]: message }
  }
  return null
}

/** Refuse changes that would leave nobody able to administer the system. */
async function otherActiveAdmins(exceptId: string): Promise<number> {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(appUser)
    .where(and(eq(appUser.role, "sys_admin"), eq(appUser.isActive, true), ne(appUser.id, exceptId)))
  return count
}

/** The chosen site must exist and be active (keeping an already-assigned deactivated site is allowed). */
async function checkSite(siteId: string | null, currentSiteId: string | null): Promise<string | null> {
  if (!siteId || siteId === currentSiteId) return null
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(siteId)) return "Choose a site from the list."
  const [row] = await db.select({ active: site.active }).from(site).where(eq(site.id, siteId)).limit(1)
  if (!row) return "Choose a site from the list."
  if (!row.active) return "This site is deactivated. Choose an active site."
  return null
}

export async function createUser(_prev: UserFormState | null, formData: FormData): Promise<UserFormState> {
  const admin = await requireRole("sys_admin")
  const values = formValues(formData, FIELDS)
  const parsed = userFieldsSchema.safeParse(values)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values }

  const duplicate = await duplicateField(parsed.data)
  if (duplicate) return { ok: false, fieldErrors: duplicate, values }
  const siteProblem = await checkSite(parsed.data.siteId, null)
  if (siteProblem) return { ok: false, fieldErrors: { siteId: siteProblem }, values }

  const temporaryPassword = generateTemporaryPassword()
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_COST)

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(appUser)
      .values({ ...parsed.data, passwordHash, mustChangePassword: true, createdById: admin.id, updatedById: admin.id })
      .returning()
    await audit(tx, {
      user: { id: admin.id, username: admin.username },
      action: "create",
      model: "user",
      recordId: row.id,
      before: null,
      after: { ...auditable(row), passwordHash: "[set]" },
    })
    return row
  })

  revalidatePath("/admin/users")
  return {
    ok: true,
    message: `${created.fullName} can now sign in as “${created.username}” with this temporary password. They must change it at first login.`,
    temporaryPassword,
  }
}

export async function updateUser(
  userId: string,
  _prev: UserFormState | null,
  formData: FormData
): Promise<UserFormState> {
  const admin = await requireRole("sys_admin")
  const values = formValues(formData, FIELDS)
  const parsed = userFieldsSchema.safeParse(values)
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsOf(parsed.error), values }

  const [before] = await db.select().from(appUser).where(eq(appUser.id, userId)).limit(1)
  if (!before) return { ok: false, message: "This user no longer exists.", values }

  const duplicate = await duplicateField(parsed.data, userId)
  if (duplicate) return { ok: false, fieldErrors: duplicate, values }
  const siteProblem = await checkSite(parsed.data.siteId, before.siteId)
  if (siteProblem) return { ok: false, fieldErrors: { siteId: siteProblem }, values }

  if (before.role === "sys_admin" && parsed.data.role !== "sys_admin" && (await otherActiveAdmins(userId)) === 0) {
    return { ok: false, fieldErrors: { role: "This is the only active system administrator. Make someone else an administrator first." }, values }
  }

  // Nothing changed: no write and no empty audit entry.
  const unchanged = FIELDS.every((f) => (before[f] ?? null) === (parsed.data[f] ?? null))
  if (unchanged) return { ok: true, message: "No changes to save.", values }

  await db.transaction(async (tx) => {
    const [after] = await tx
      .update(appUser)
      .set({ ...parsed.data, updatedAt: new Date(), updatedById: admin.id })
      .where(eq(appUser.id, userId))
      .returning()
    await audit(tx, {
      user: { id: admin.id, username: admin.username },
      action: "update",
      model: "user",
      recordId: userId,
      before: auditable(before),
      after: auditable(after),
    })
  })

  revalidatePath("/admin/users")
  return { ok: true, message: "Changes saved." }
}

/** Deactivate or reactivate. A deactivated user is blocked at once (session re-checked per request). */
export async function setUserActive(userId: string, active: boolean): Promise<UserFormState> {
  const admin = await requireRole("sys_admin")
  if (!active && userId === admin.id) return { ok: false, message: "You cannot deactivate your own account." }

  const [before] = await db.select().from(appUser).where(eq(appUser.id, userId)).limit(1)
  if (!before) return { ok: false, message: "This user no longer exists." }
  if (!active && before.role === "sys_admin" && (await otherActiveAdmins(userId)) === 0) {
    return { ok: false, message: "This is the only active system administrator." }
  }
  if (before.isActive === active) return { ok: true }

  await db.transaction(async (tx) => {
    const [after] = await tx
      .update(appUser)
      .set({ isActive: active, updatedAt: new Date(), updatedById: admin.id })
      .where(eq(appUser.id, userId))
      .returning()
    await audit(tx, {
      user: { id: admin.id, username: admin.username },
      action: "update",
      model: "user",
      recordId: userId,
      before: auditable(before),
      after: auditable(after),
    })
  })

  revalidatePath("/admin/users")
  return { ok: true, message: active ? "Account reactivated." : "Account deactivated. The person is signed out at once." }
}

/** New temporary password, shown once; also clears a lockout. */
export async function resetUserPassword(userId: string): Promise<UserFormState> {
  const admin = await requireRole("sys_admin")
  const [before] = await db.select().from(appUser).where(eq(appUser.id, userId)).limit(1)
  if (!before) return { ok: false, message: "This user no longer exists." }

  const temporaryPassword = generateTemporaryPassword()
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_COST)

  await db.transaction(async (tx) => {
    await tx
      .update(appUser)
      .set({
        passwordHash,
        mustChangePassword: true,
        failedLoginCount: 0,
        lockedUntil: null,
        updatedAt: new Date(),
        updatedById: admin.id,
      })
      .where(eq(appUser.id, userId))
    await audit(tx, {
      user: { id: admin.id, username: admin.username },
      action: "password_reset",
      model: "user",
      recordId: userId,
      changes: { username: before.username, unlocked: before.lockedUntil !== null },
    })
  })

  revalidatePath("/admin/users")
  return {
    ok: true,
    message: `New temporary password for “${before.username}”. They must change it at their next login.`,
    temporaryPassword,
  }
}

/** Clear a lockout without changing the password. */
export async function unlockUser(userId: string): Promise<UserFormState> {
  const admin = await requireRole("sys_admin")
  const [before] = await db.select().from(appUser).where(eq(appUser.id, userId)).limit(1)
  if (!before) return { ok: false, message: "This user no longer exists." }

  await db.transaction(async (tx) => {
    const [after] = await tx
      .update(appUser)
      .set({ failedLoginCount: 0, lockedUntil: null, updatedAt: new Date(), updatedById: admin.id })
      .where(eq(appUser.id, userId))
      .returning()
    await audit(tx, {
      user: { id: admin.id, username: admin.username },
      action: "update",
      model: "user",
      recordId: userId,
      before: auditable(before),
      after: auditable(after),
    })
  })

  revalidatePath("/admin/users")
  return { ok: true, message: "Account unlocked." }
}

