"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { WarningIcon } from "@phosphor-icons/react"
import { FormField, FormMessage, SelectInput, TextInput, controlClass } from "@/components/forms/form-field"
import { Button } from "@/components/ui/button"
import { notify } from "@/components/ui/toast"
import { saveTrip } from "@/lib/actions/trips"
import { WEIGHT_METHOD_LABELS, WEIGHT_METHODS, type RecordFormState } from "@/lib/records/rules"
import { LOAD_TYPE_LABELS, LOAD_TYPES } from "@/lib/trips/definitions"
import type { TripFormOptions } from "@/lib/trips/queries"
import { cn } from "@/lib/utils"

/**
 * Truck-trip entry and edit form (TRK-01). One column, large controls, numeric keypad
 * for the weight, and no default on weighed/estimated (DQ-02). Warnings come back from
 * the server; "Save anyway" re-submits with confirm=1 (DQ-03).
 */
export function TripForm({
  mode,
  tripId,
  defaults,
  options,
  fixedSiteName,
  needsReason,
  today,
}: {
  mode: "create" | "edit"
  tripId?: string
  defaults: Record<string, string>
  options: TripFormOptions
  /** Site-bound users: their site, shown instead of a picker. */
  fixedSiteName: string | null
  /** Admin edits need a reason (§7.2). */
  needsReason: boolean
  today: string
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(
    saveTrip.bind(null, tripId ?? null),
    undefined
  )


  useEffect(() => {
    if (!state) return
    if (state.ok && mode === "create") {
      const id = state.id
      notify.success(state.message ?? "Truck trip saved.", id ? { action: { label: "View trip", onClick: () => router.push(`/trips/${id}`) } } : undefined)
    } else if (state.ok) {
      notify.success(state.message ?? "Changes saved.")
      router.push(`/trips/${state.id ?? tripId}`)
    } else if (state.message) {
      notify.error(state.message)
    } else if (state.fieldErrors) {
      // Move focus to the first field with an error.
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per result
  }, [state])

  // After a new trip is saved, a fresh form (new key) that keeps the date: clerks enter several.
  const values = state?.ok ? { ...defaults, tripDate: state.values?.tripDate ?? "" } : (state?.values ?? defaults)
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)

  return (
    <TripFields
      key={formKey}
      {...{ state, formAction, pending, values, options, fixedSiteName, needsReason, today, mode, tripId }}
      onCancel={() => router.push(tripId ? `/trips/${tripId}` : "/trips")}
    />
  )
}

function TripFields({
  state,
  formAction,
  pending,
  values,
  options,
  fixedSiteName,
  needsReason,
  today,
  mode,
  onCancel,
}: {
  state: RecordFormState | undefined
  formAction: (formData: FormData) => void
  pending: boolean
  values: Record<string, string>
  options: TripFormOptions
  fixedSiteName: string | null
  needsReason: boolean
  today: string
  mode: "create" | "edit"
  tripId?: string
  onCancel: () => void
}) {
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const [subCountyId, setSubCountyId] = useState(values.originSubCountyId ?? "")
  const [vehicleId, setVehicleId] = useState(values.vehicleId ?? "")
  const vehicle = options.vehicles.find((v) => v.value === vehicleId)
  const wards = options.wards.filter((w) => w.subCountyId === subCountyId)

  return (
    <form action={formAction} noValidate className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <FormField id="tripDate" label="Date" error={errors.tripDate}>
          {(p) => <TextInput {...p} name="tripDate" type="date" max={today} defaultValue={values.tripDate ?? today} required />}
        </FormField>
        <FormField id="arrivalTime" label="Arrival time" error={errors.arrivalTime}>
          {(p) => <TextInput {...p} name="arrivalTime" type="time" defaultValue={values.arrivalTime?.slice(0, 5) ?? ""} required />}
        </FormField>
      </div>

      <FormField
        id="vehicleId"
        label="Vehicle"
        error={errors.vehicleId}
        hint={vehicle?.capacityKg ? `Capacity ${Number(vehicle.capacityKg).toLocaleString("en-KE")} kg` : undefined}
      >
        {(p) => (
          <SelectInput {...p} name="vehicleId" defaultValue={values.vehicleId ?? ""} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">Choose a vehicle</option>
            {options.vehicles.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>

      <FormField id="driverName" label="Driver name" optional error={errors.driverName}>
        {(p) => <TextInput {...p} name="driverName" autoComplete="off" defaultValue={values.driverName ?? ""} />}
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="originSubCountyId" label="Came from (sub-county)" error={errors.originSubCountyId}>
          {(p) => (
            <SelectInput {...p} name="originSubCountyId" defaultValue={values.originSubCountyId ?? ""} onChange={(e) => setSubCountyId(e.target.value)}>
              <option value="">Choose a sub-county</option>
              {options.subCounties.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
        <FormField id="originWardId" label="Ward" optional error={errors.originWardId}>
          {(p) => (
            <SelectInput {...p} key={subCountyId} name="originWardId" defaultValue={values.originWardId ?? ""} disabled={!subCountyId}>
              <option value="">{subCountyId ? (wards.length ? "Choose a ward" : "No wards listed") : "Choose a sub-county first"}</option>
              {wards.map((w) => (
                <option key={w.value} value={w.value}>
                  {w.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      </div>

      {fixedSiteName ? (
        <div className="space-y-1.5">
          <p className="text-subhead font-medium">Destination</p>
          <p className="flex h-11 items-center rounded-md border border-dashed px-3 text-callout text-muted-foreground sm:h-10">{fixedSiteName}</p>
        </div>
      ) : (
        <FormField id="siteId" label="Destination site" error={errors.siteId}>
          {(p) => (
            <SelectInput {...p} name="siteId" defaultValue={values.siteId ?? ""}>
              <option value="">Choose a site</option>
              {options.sites.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      )}

      <ChoiceGroup
        name="loadType"
        label="Load type"
        error={errors.loadType}
        value={values.loadType}
        choices={LOAD_TYPES.map((t) => ({ value: t, label: LOAD_TYPE_LABELS[t] }))}
      />

      <FormField id="weightKg" label="Load weight (kg)" error={errors.weightKg}>
        {(p) => (
          <div className="relative">
            <TextInput {...p} name="weightKg" inputMode="decimal" autoComplete="off" placeholder="0" defaultValue={values.weightKg ?? ""} className="pr-12 tabular-nums" />
            <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-callout text-muted-foreground">kg</span>
          </div>
        )}
      </FormField>

      <ChoiceGroup
        name="weightMethod"
        label="Was it weighed or estimated?"
        error={errors.weightMethod}
        value={values.weightMethod}
        choices={WEIGHT_METHODS.map((m) => ({ value: m, label: WEIGHT_METHOD_LABELS[m] }))}
      />

      <FormField id="notes" label="Notes" optional error={errors.notes}>
        {(p) => <textarea {...p} name="notes" rows={3} defaultValue={values.notes ?? ""} className={cn(controlClass, "h-auto py-2.5")} />}
      </FormField>

      {needsReason && (
        <FormField id="reason" label="Reason for the change" hint="Kept in the audit log." error={errors.reason}>
          {(p) => <TextInput {...p} name="reason" defaultValue={values.reason ?? ""} />}
        </FormField>
      )}

      {state && !state.ok && state.warnings && state.warnings.length > 0 && (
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
      )}

      {state && !state.ok && state.fieldErrors && Object.keys(state.fieldErrors).length > 1 && (
        <FormMessage tone="error">Check the {Object.keys(state.fieldErrors).length} fields marked in red.</FormMessage>
      )}

      <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="h-11 sm:h-10" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="h-11 sm:h-10" disabled={pending}>
          {pending ? "Saving…" : mode === "create" ? "Save trip" : "Save changes"}
        </Button>
      </div>
    </form>
  )
}

/** Large radio buttons as a segmented choice, with no default (DQ-02). */
function ChoiceGroup({
  name,
  label,
  choices,
  value,
  error,
}: {
  name: string
  label: string
  choices: { value: string; label: string }[]
  value?: string
  error?: string
}) {
  return (
    <fieldset className="space-y-1.5" aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-1.5 text-subhead font-medium">{label}</legend>
      <div className={cn("grid gap-2", choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3")}>
        {choices.map((c) => (
          <label
            key={c.value}
            className={cn(
              "flex h-11 cursor-pointer items-center justify-center rounded-md border bg-card px-3 text-callout font-medium transition-colors hover:border-border-strong sm:h-10",
              "has-checked:border-foreground has-checked:bg-foreground has-checked:text-background",
              "has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
              error && "border-destructive"
            )}
          >
            <input type="radio" name={name} value={c.value} defaultChecked={value === c.value} className="sr-only" />
            {c.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} className="text-footnote text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  )
}
