"use client"

import Link from "next/link"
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
}: {
  action: Action
  defaults: UserFormDefaults
  mode: "create" | "edit"
}) {
  const [state, formAction, pending] = useActionState<UserFormState | null, FormData>(action, null)
  const errors = state?.fieldErrors ?? {}
  const values = state?.values ?? defaults

  if (mode === "create" && state?.ok && state.temporaryPassword) {
    return (
      <div className="space-y-4">
        <TemporaryPassword message={state.message ?? ""} password={state.temporaryPassword} />
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/users" className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-callout font-semibold text-primary-foreground">
            Back to users
          </Link>
          <Link href="/admin/users/new" className="inline-flex h-11 items-center rounded-xl border px-4 text-callout font-medium">
            Add another user
          </Link>
        </div>
      </div>
    )
  }

  return (
    // key: reset the uncontrolled inputs to the returned values after a failed submit
    <form key={JSON.stringify(values)} action={formAction} className="space-y-5" noValidate>
      {state?.ok && state.message && <FormMessage tone="success">{state.message}</FormMessage>}
      {state && !state.ok && state.message && <FormMessage tone="error">{state.message}</FormMessage>}

      <FormField id="fullName" label="Full name" error={errors.fullName}>
        {(a11y) => <TextInput {...a11y} name="fullName" defaultValue={values.fullName} autoComplete="off" required />}
      </FormField>

      <FormField
        id="username"
        label="Username"
        hint="Used to sign in. Lower case letters, numbers, dot, dash or underscore."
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
        hint="MRF supervisors and data clerks will be linked to one site once sites are set up."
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

      <div className="flex flex-wrap gap-3 pt-1">
        <Button type="submit" disabled={pending} className="h-12 rounded-xl px-6 text-body font-semibold">
          {pending && <SpinnerGapIcon className="size-5 animate-spin" aria-hidden />}
          {mode === "create" ? "Create user" : "Save changes"}
        </Button>
        <Link href="/admin/users" className="inline-flex h-12 items-center rounded-xl px-4 text-callout font-medium text-primary">
          Cancel
        </Link>
      </div>
    </form>
  )
}
