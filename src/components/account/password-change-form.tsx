"use client"

import { useActionState } from "react"
import { SpinnerGapIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { FormField, FormMessage, PasswordInput } from "@/components/forms/form-field"
import { changeOwnPassword, type PasswordFormState } from "@/lib/actions/account"
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/credentials"

export function PasswordChangeForm({ forced = false }: { forced?: boolean }) {
  const [state, action, pending] = useActionState<PasswordFormState | null, FormData>(changeOwnPassword, null)
  const errors = state?.fieldErrors ?? {}

  return (
    <form action={action} className="space-y-5" noValidate>
      {state?.ok && state.message && <FormMessage tone="success">{state.message}</FormMessage>}
      {state && !state.ok && state.message && <FormMessage tone="error">{state.message}</FormMessage>}

      <FormField
        id="currentPassword"
        label={forced ? "Temporary password" : "Current password"}
        error={errors.currentPassword}
      >
        {(a11y) => <PasswordInput {...a11y} name="currentPassword" autoComplete="current-password" required />}
      </FormField>

      <FormField
        id="newPassword"
        label="New password"
        hint={`At least ${PASSWORD_MIN_LENGTH} characters, with letters and numbers.`}
        error={errors.newPassword}
      >
        {(a11y) => <PasswordInput {...a11y} name="newPassword" autoComplete="new-password" required />}
      </FormField>

      <FormField id="confirmPassword" label="New password again" error={errors.confirmPassword}>
        {(a11y) => <PasswordInput {...a11y} name="confirmPassword" autoComplete="new-password" required />}
      </FormField>

      <Button type="submit" disabled={pending} className="h-11 sm:h-10 w-full rounded-md text-subhead font-medium sm:w-auto sm:px-6">
        {pending && <SpinnerGapIcon className="size-5 animate-spin" aria-hidden />}
        {forced ? "Save and continue" : "Change password"}
      </Button>
    </form>
  )
}
