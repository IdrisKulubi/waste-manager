"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { notify } from "@/components/ui/toast"
import { resetUserPassword, setUserActive, unlockUser } from "@/lib/actions/users"
import type { UserFormState } from "@/lib/users/validation"
import { TemporaryPassword } from "./temporary-password"

/** Deactivate / reactivate, reset password, unlock. Each asks for confirmation first. */
export function AccountActions({
  userId,
  isActive,
  locked,
  isSelf,
}: {
  userId: string
  isActive: boolean
  locked: boolean
  isSelf: boolean
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [result, setResult] = useState<UserFormState | null>(null)

  function run(question: string, fn: () => Promise<UserFormState>) {
    if (!window.confirm(question)) return
    startTransition(async () => {
      const r = await fn()
      // A temporary password must stay on screen to be copied; everything else is a toast.
      if (r.ok && r.temporaryPassword) setResult(r)
      else if (r.ok) notify.success(r.message ?? "Done.")
      else notify.error(r.message ?? "Something went wrong.")
      router.refresh()
    })
  }

  const buttonClass =
    "inline-flex h-11 sm:h-10 items-center rounded-md border px-4 text-callout font-medium outline-none hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/40 disabled:opacity-50"

  return (
    <div className="space-y-4">
      {result?.ok && result.temporaryPassword && (
        <TemporaryPassword message={result.message ?? ""} password={result.temporaryPassword} />
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          className={buttonClass}
          onClick={() =>
            run(
              "Create a new temporary password? The current password stops working at once.",
              () => resetUserPassword(userId)
            )
          }
        >
          Reset password
        </button>

        {locked && (
          <button type="button" disabled={pending} className={buttonClass} onClick={() => run("Unlock this account?", () => unlockUser(userId))}>
            Unlock
          </button>
        )}

        {isActive ? (
          !isSelf && (
            <button
              type="button"
              disabled={pending}
              className={`${buttonClass} border-destructive/40 text-destructive hover:bg-destructive/10`}
              onClick={() =>
                run(
                  "Deactivate this account? The person is signed out at once and cannot sign in. Their records are kept.",
                  () => setUserActive(userId, false)
                )
              }
            >
              Deactivate
            </button>
          )
        ) : (
          <button type="button" disabled={pending} className={buttonClass} onClick={() => run("Reactivate this account?", () => setUserActive(userId, true))}>
            Reactivate
          </button>
        )}
      </div>
    </div>
  )
}
