"use client"

import { useActionState, useEffect, useState } from "react"
import { SpinnerGapIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { notify } from "@/components/ui/toast"
import { FormField, SelectInput, TextInput } from "@/components/forms/form-field"
import { APP_ROLES, ROLE_LABELS, isSiteBound } from "@/lib/auth/roles"
import type { PickOption } from "@/lib/reference/queries"
import type { UserFormState } from "@/lib/users/validation"
import { TemporaryPassword } from "./temporary-password"

type Action = (prev: UserFormState | null, formData: FormData) => Promise<UserFormState>

export interface UserFormDefaults {
  username: string
  fullName: string
  phone: string
  email: string
  role: string
  siteId: string
}

export function UserForm({
  action,
  defaults,
  mode,
  onCancel,
  onAddAnother,
  siteOptions,
}: {
  siteOptions: PickOption[]
  action: Action
  defaults: UserFormDefaults
  mode: "create" | "edit"
  onCancel: () => void
  onAddAnother?: () => void
}) {
  const [state, formAction, pending] = useActionState<UserFormState | null, FormData>(action, null)
  const errors = state?.fieldErrors ?? {}
  const values = state?.values ?? defaults
  // Role is controlled so the site picker appears as soon as a site-bound role is chosen.
  const [role, setRole] = useState(values.role)
  const needsSite = isSiteBound(role as Parameters<typeof isSiteBound>[0])

  // Edits: close and confirm with a toast. Creates stay open to show the temporary password.
  useEffect(() => {
    if (!state) return
    if (state.ok && mode === "edit") {
      notify.success(state.message ?? "Changes saved.")
      onCancel()
    } else if (!state.ok && state.message && !state.fieldErrors) {
      notify.error(state.message)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per result
  }, [state])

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
        hint="Clerks and MRF supervisors work at one site."
        error={errors.role}
      >
        {(a11y) => (
          <SelectInput {...a11y} name="role" value={role} onChange={(e) => setRole(e.target.value)} required>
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

      {needsSite && (
        <FormField id="siteId" label="Site" hint={siteOptions.length ? undefined : "No sites yet: add one under Reference lists → Sites."} error={errors.siteId}>
          {(a11y) => (
            <SelectInput {...a11y} name="siteId" defaultValue={values.siteId ?? ""} required>
              <option value="">Choose a site</option>
              {siteOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      )}
      </div>

      <div className="flex flex-row-reverse flex-wrap gap-3 border-t pt-4">
        <Button type="submit" disabled={pending} className="h-11 sm:h-10 rounded-md px-4 text-subhead font-medium">
          {pending && <SpinnerGapIcon className="size-5 animate-spin" aria-hidden />}
          {mode === "create" ? "Create user" : "Save changes"}
        </Button>
        <button type="button" onClick={onCancel} className="inline-flex h-11 sm:h-10 items-center rounded-md px-4 text-callout font-medium text-primary">
          Cancel
        </button>
      </div>
    </form>
  )
}
