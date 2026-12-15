"use server"

import bcrypt from "bcryptjs"
import { eq } from "drizzle-orm"
import { redirect } from "next/navigation"
import { signOut, unstable_update } from "@/auth"
import db from "@/db/drizzle"
import { appUser } from "@/db/schema"
import { audit } from "@/lib/audit"
import { BCRYPT_COST, passwordProblems } from "@/lib/auth/credentials"
import { homeForRole } from "@/lib/auth/roles"
import { getCurrentUser, requireUser } from "@/lib/auth/session"

export interface PasswordFormState {
  ok: boolean
  message?: string
  fieldErrors?: { currentPassword?: string; newPassword?: string; confirmPassword?: string }
}

/** Change your own password (ADM-05). Also completes a forced change after first login. */
export async function changeOwnPassword(
  _prev: PasswordFormState | null,
  formData: FormData
): Promise<PasswordFormState> {
  const user = await requireUser({ allowPasswordChangePending: true })
  const currentPassword = String(formData.get("currentPassword") ?? "")
  const newPassword = String(formData.get("newPassword") ?? "")
  const confirmPassword = String(formData.get("confirmPassword") ?? "")

  const fieldErrors: PasswordFormState["fieldErrors"] = {}
  if (!currentPassword) fieldErrors.currentPassword = "Enter your current password."
  const problems = passwordProblems(newPassword, { username: user.username, currentPassword })
  if (problems.length) fieldErrors.newPassword = problems.join(" ")
  if (newPassword !== confirmPassword) fieldErrors.confirmPassword = "The two new passwords do not match."
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors }

  const [row] = await db
    .select({ passwordHash: appUser.passwordHash, mustChangePassword: appUser.mustChangePassword })
    .from(appUser)
    .where(eq(appUser.id, user.id))
    .limit(1)
  if (!row || !(await bcrypt.compare(currentPassword, row.passwordHash))) {
    return { ok: false, fieldErrors: { currentPassword: "That is not your current password." } }
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST)
  const now = new Date()
  await db.transaction(async (tx) => {
    await tx
      .update(appUser)
      .set({ passwordHash, mustChangePassword: false, passwordChangedAt: now, updatedAt: now, updatedById: user.id })
      .where(eq(appUser.id, user.id))
    await audit(tx, {
      user: { id: user.id, username: user.username },
      action: "password_change",
      model: "user",
      recordId: user.id,
      changes: { forced: row.mustChangePassword },
    })
  })

  // Refresh the session token from the database (clears the forced-change flag).
  await unstable_update({})

  if (row.mustChangePassword) redirect(homeForRole(user.role))
  return { ok: true, message: "Your password has been changed." }
}

/** Sign out, recorded in the audit log. */
export async function signOutAction(): Promise<void> {
  const user = await getCurrentUser()
  if (user) {
    await audit(db, { user: { id: user.id, username: user.username }, action: "logout", model: "user", recordId: user.id })
  }
  await signOut({ redirectTo: "/login" })
}
