"use client"

import { useActionState, useState } from "react"
import { SpinnerGapIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { FormField, FormMessage, SelectInput, TextInput } from "@/components/forms/form-field"
import type { FieldDef, ReferenceDefinition, ReferenceFormState } from "@/lib/reference/definitions"
import type { PickLists } from "@/lib/reference/queries"
import { cn } from "@/lib/utils"

type Action = (prev: ReferenceFormState | null, formData: FormData) => Promise<ReferenceFormState>

/** Add / edit form for any reference list, built from its definition (two columns on wide screens). */
export function ReferenceForm({
  def,
  action,
  defaults,
  pickLists,
  mode,
  onCancel,
  onAddAnother,
}: {
  def: ReferenceDefinition
  action: Action
  defaults: Record<string, string>
  pickLists: PickLists
  mode: "create" | "edit"
  onCancel: () => void
  onAddAnother?: () => void
}) {
  const [state, formAction, pending] = useActionState<ReferenceFormState | null, FormData>(action, null)
  const errors = state?.fieldErrors ?? {}
  const values = state?.values ?? defaults
  // Selects that other fields filter on (sub-county → ward) are controlled.
  const [controlled, setControlled] = useState<Record<string, string>>(values)

  if (mode === "create" && state?.ok) {
    return (
      <div className="space-y-4">
        <FormMessage tone="success">{state.message}</FormMessage>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={onCancel} className="h-11 rounded-md px-4 text-subhead sm:h-10">
            Done
          </Button>
          {onAddAnother && (
            <Button type="button" variant="outline" onClick={onAddAnother} className="h-11 rounded-md px-4 text-subhead sm:h-10">
              Add another {def.singular}
            </Button>
          )}
        </div>
      </div>
    )
  }

  const isFilter = (name: string) => def.fields.some((f) => f.filterBy === name)

  return (
    <form key={JSON.stringify(state?.values ?? null)} action={formAction} className="space-y-4" noValidate>
      {state?.ok && state.message && <FormMessage tone="success">{state.message}</FormMessage>}
      {state && !state.ok && state.message && <FormMessage tone="error">{state.message}</FormMessage>}

      <div className="grid gap-4 sm:grid-cols-2">
        {def.fields.map((f) => (
          <div key={f.name} className={cn(f.wide && "sm:col-span-2")}>
            <Field
              field={f}
              value={values[f.name] ?? ""}
              error={errors[f.name]}
              pickLists={pickLists}
              filterValue={f.filterBy ? controlled[f.filterBy] : undefined}
              onChange={isFilter(f.name) ? (v) => setControlled((c) => ({ ...c, [f.name]: v })) : undefined}
            />
          </div>
        ))}
      </div>

      <div className="flex flex-row-reverse flex-wrap gap-3 border-t pt-4">
        <Button type="submit" disabled={pending} className="h-11 rounded-md px-4 text-subhead sm:h-10">
          {pending && <SpinnerGapIcon className="size-5 animate-spin" aria-hidden />}
          {mode === "create" ? `Add ${def.singular}` : "Save changes"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} className="h-11 rounded-md px-4 text-subhead sm:h-10">
          {state?.ok ? "Close" : "Cancel"}
        </Button>
      </div>
    </form>
  )
}

function Field({
  field: f,
  value,
  error,
  pickLists,
  filterValue,
  onChange,
}: {
  field: FieldDef
  value: string
  error?: string
  pickLists: PickLists
  filterValue?: string
  onChange?: (value: string) => void
}) {
  const id = `ref-${f.name}`

  if (f.kind === "checkbox") {
    return (
      <label htmlFor={id} className="flex h-full min-h-11 items-center gap-3 rounded-md border px-3 text-callout sm:min-h-10">
        <input id={id} type="checkbox" name={f.name} defaultChecked={value === "on"} className="size-4 accent-foreground" />
        {f.label}
      </label>
    )
  }

  if (f.kind === "materials") {
    const chosen = new Set(value.split(",").filter(Boolean))
    return (
      <fieldset className="space-y-1.5">
        <legend className="text-subhead font-medium">
          {f.label}
          {f.optional && <span className="font-normal text-muted-foreground"> (optional)</span>}
        </legend>
        <div className="grid max-h-56 gap-1 overflow-y-auto rounded-md border p-2 sm:grid-cols-2">
          {pickLists.materials.map((m) => (
            <label key={m.value} className="flex min-h-9 items-center gap-2.5 rounded-md px-2 text-callout hover:bg-accent/60">
              <input type="checkbox" name={f.name} value={m.value} defaultChecked={chosen.has(m.value)} className="size-4 accent-foreground" />
              {m.label}
            </label>
          ))}
        </div>
        {error && <p className="text-footnote text-destructive">{error}</p>}
      </fieldset>
    )
  }

  return (
    <FormField id={id} label={f.label} hint={f.hint} error={error} optional={f.optional}>
      {(a11y) => {
        if (f.kind === "select") {
          let opts = f.options ?? (f.optionsFrom ? pickLists[f.optionsFrom] : [])
          if (f.filterBy) {
            opts = (opts as { value: string; label: string; parent?: string }[]).filter((o) => o.parent === filterValue)
          }
          return (
            <SelectInput
              {...a11y}
              name={f.name}
              // Re-mount when the parent filter changes so a ward from another sub-county is cleared.
              key={f.filterBy ? `${f.name}-${filterValue ?? ""}` : f.name}
              defaultValue={opts.some((o) => o.value === value) ? value : ""}
              onChange={onChange ? (e) => onChange(e.target.value) : undefined}
            >
              <option value="">{f.optional ? "None" : `Choose ${f.label.toLowerCase()}`}</option>
              {opts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectInput>
          )
        }
        return (
          <TextInput
            {...a11y}
            name={f.name}
            defaultValue={value}
            placeholder={f.placeholder}
            inputMode={f.kind === "decimal" ? "decimal" : undefined}
            autoComplete="off"
            className={cn(f.name === "code" || f.name === "registration" || f.name === "kraPin" ? "uppercase" : "")}
          />
        )
      }}
    </FormField>
  )
}
