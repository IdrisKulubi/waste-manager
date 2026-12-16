"use client"

import { useActionState } from "react"
import { SpinnerGapIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { FormField, FormMessage, SelectInput, TextInput } from "@/components/forms/form-field"
import { APP_ROLES, ROLE_LABELS, isSiteBound } from "@/lib/auth/roles"
import type { UserFormState } from "@/lib/users/validation"
import { TemporaryPassword } from "./temporary-password"

type Action = (prev: UserFormState | null, formData: FormData) => Promise<UserFormState>

export interface UserFormDefaults {
  username: string
  fullName: string
  phone: string
  email: string
  role: string
}

export function UserForm({
  action,
  defaults,
  mode,
  onCancel,
  onAddAnother,
}: {
  action: Action
  defaults: UserFormDefaults
  mode: "create" | "edit"
  onCancel: () => void
  onAddAnother?: () => void
}) {
  const [state, formAction, pending] = useActionState<UserFormState | null, FormData>(action, null)
  const errors = state?.fieldErrors ?? {}
  const values = state?.values ?? defaults

  if (mode === "create" && state?.ok && state.temporaryPassword) {
    return (
      <div className="space-y-4">
        <TemporaryPassword message={state.message ?? ""} password={state.temporaryPassword} />
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onCancel} className="inline-flex h-11 sm:h-10 items-center rounded-md bg-primary px-4 text-callout font-medium text-primary-foreground">
            Done
          </button>
          {onAddAnother && (
            <button type="button" onClick={onAddAnother} className="inline-flex h-11 sm:h-10 items-center rounded-md border px-4 text-callout font-medium">
              Add another user
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    // key: reset the uncontrolled inputs to the returned values after a failed submit
    <form key={JSON.stringify(values)} action={formAction} className="space-y-4" noValidate>
      {state?.ok && state.message && <FormMessage tone="success">{state.message}</FormMessage>}
      {state && !state.ok && state.message && <FormMessage tone="error">{state.message}</FormMessage>}

      <div className="grid gap-4 sm:grid-cols-2">
      <FormField id="fullName" label="Full name" error={errors.fullName}>
        {(a11y) => <TextInput {...a11y} name="fullName" defaultValue={values.fullName} autoComplete="off" required />}
      </FormField>

      <FormField
        id="username"
        label="Username"
        hint="Used to sign in: lower case, numbers, . _ -"
        error={errors.username}
      >
        {(a11y) => (
          <TextInput {...a11y} name="username" defaultValue={values.username} autoCapitalize="none" autoComplete="off" spellCheck={false} required />
        )}
      </FormField>

      <FormField id="phone" label="Phone number" optional hint="Can also be used to sign in." error={errors.phone}>
        {(a11y) => <TextInput {...a11y} name="phone" type="tel" inputMode="tel" defaultValue={values.phone} autoComplete="off" />}
      </FormField>

      <FormField id="email" label="Email" optional error={errors.email}>
        {(a11y) => <TextInput {...a11y} name="email" type="email" inputMode="email" defaultValue={values.email} autoComplete="off" />}
      </FormField>

      <FormField
        id="role"
        label="Role"
        hint="Clerks and MRF supervisors get one site once sites are set up."
        error={errors.role}
      >
        {(a11y) => (
          <SelectInput {...a11y} name="role" defaultValue={values.role} required>
            <option value="" disabled>
              Choose a role
            </option>
            {APP_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
                {isSiteBound(r) ? " (one site)" : ""}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>
      </div>

      <div className="flex flex-row-reverse flex-wrap gap-3 border-t pt-4">
        <Button type="submit" disabled={pending} className="h-11 sm:h-10 rounded-md px-4 text-subhead font-medium">
          {pending && <SpinnerGapIcon className="size-5 animate-spin" aria-hidden />}
          {mode === "create" ? "Create user" : "Save changes"}
        </Button>
        <button type="button" onClick={onCancel} className="inline-flex h-11 sm:h-10 items-center rounded-md px-4 text-callout font-medium text-primary">
          {state?.ok ? "Close" : "Cancel"}
        </button>
      </div>
    </form>
  )
}
