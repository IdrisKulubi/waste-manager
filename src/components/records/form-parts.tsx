"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { WarningIcon } from "@phosphor-icons/react"
import { FormField, FormMessage, TextInput, controlClass } from "@/components/forms/form-field"
import { Button } from "@/components/ui/button"
import { notify } from "@/components/ui/toast"
import type { RecordFormState } from "@/lib/records/rules"
import { cn } from "@/lib/utils"

/** DQ-03: warnings the user can save past. "Save anyway" re-submits with confirm=1. */
export function RecordWarnings({ state, pending }: { state: RecordFormState | undefined; pending: boolean }) {
  if (!state || state.ok || !state.warnings?.length) return null
  return (
    <div role="alert" className="space-y-3 rounded-md border border-warning/40 bg-warning-bg p-4">
      <div className="flex gap-2.5">
        <WarningIcon className="mt-0.5 size-5 shrink-0 text-warning" weight="fill" aria-hidden="true" />
        <ul className="space-y-1 text-callout">
          {state.warnings.map((w) => (
            <li key={w.kind}>{w.message}</li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap gap-2 pl-7.5">
        <Button type="submit" name="confirm" value="1" variant="outline" size="sm" disabled={pending}>
          Save anyway
        </Button>
        <span className="self-center text-footnote text-muted-foreground">or change the details above.</span>
      </div>
    </div>
  )
}

/** "Check the 3 fields marked in red." when more than one field failed. */
export function FieldErrorSummary({ state }: { state: RecordFormState | undefined }) {
  const n = state && !state.ok && state.fieldErrors ? Object.keys(state.fieldErrors).length : 0
  return n > 1 ? <FormMessage tone="error">Check the {n} fields marked in red.</FormMessage> : null
}

/** Weight in kg with the numeric keypad on phones. */
export function WeightInput({ id = "weightKg", label = "Weight (kg)", defaultValue, error, hint }: { id?: string; label?: string; defaultValue?: string; error?: string; hint?: string }) {
  return (
    <FormField id={id} label={label} error={error} hint={hint}>
      {(p) => (
        <div className="relative">
          <TextInput {...p} name={id} inputMode="decimal" autoComplete="off" placeholder="0" defaultValue={defaultValue ?? ""} className="pr-12 tabular-nums" />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-callout text-muted-foreground">kg</span>
        </div>
      )}
    </FormField>
  )
}

export function NotesField({ defaultValue, error }: { defaultValue?: string; error?: string }) {
  return (
    <FormField id="notes" label="Notes" optional error={error}>
      {(p) => <textarea {...p} name="notes" rows={3} defaultValue={defaultValue ?? ""} className={cn(controlClass, "h-auto py-2.5")} />}
    </FormField>
  )
}

export function ReasonField({ defaultValue, error }: { defaultValue?: string; error?: string }) {
  return (
    <FormField id="reason" label="Reason for the change" hint="Kept in the audit log." error={error}>
      {(p) => <TextInput {...p} name="reason" defaultValue={defaultValue ?? ""} />}
    </FormField>
  )
}

/** A site the user can't change (site-bound users record at their own site). */
export function FixedValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <p className="text-subhead font-medium">{label}</p>
      <p className="flex h-11 items-center rounded-md border border-dashed px-3 text-callout text-muted-foreground sm:h-10">{value}</p>
    </div>
  )
}

export function FormButtons({ pending, mode, noun, onCancel }: { pending: boolean; mode: "create" | "edit"; noun: string; onCancel: () => void }) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
      <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" className="h-11 sm:h-10" disabled={pending}>
        {pending ? "Saving…" : mode === "create" ? `Save ${noun}` : "Save changes"}
      </Button>
    </div>
  )
}

/**
 * Toasts and navigation after a save: a new record shows "Saved" with a View button
 * (the form resets for the next entry); an edit goes back to the record.
 */
export function useRecordResult(
  state: RecordFormState | undefined,
  opts: { mode: "create" | "edit"; basePath: string; recordId?: string; viewLabel: string }
) {
  const router = useRouter()
  useEffect(() => {
    if (!state) return
    if (state.ok && opts.mode === "create") {
      const id = state.id
      notify.success(state.message ?? "Saved.", id ? { action: { label: opts.viewLabel, onClick: () => router.push(`${opts.basePath}/${id}`) } } : undefined)
    } else if (state.ok) {
      notify.success(state.message ?? "Changes saved.")
      router.push(`${opts.basePath}/${state.id ?? opts.recordId}`)
    } else if (state.message) {
      notify.error(state.message)
    } else if (state.fieldErrors) {
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per result
  }, [state])
  return router
}
