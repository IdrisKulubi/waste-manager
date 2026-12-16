"use client"

import { useActionState, useState } from "react"
import { useRouter } from "next/navigation"
import { FormField, SelectInput, TextInput } from "@/components/forms/form-field"
import { ChoiceGroup } from "@/components/records/choice-group"
import { FieldErrorSummary, FixedValue, FormButtons, NotesField, ReasonField, RecordWarnings, WeightInput, useRecordResult } from "@/components/records/form-parts"
import { saveTrip } from "@/lib/actions/trips"
import { WEIGHT_METHOD_LABELS, WEIGHT_METHODS, type RecordFormState } from "@/lib/records/rules"
import { LOAD_TYPE_LABELS, LOAD_TYPES } from "@/lib/trips/definitions"
import type { TripFormOptions } from "@/lib/trips/queries"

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


  useRecordResult(state, { mode, basePath: "/trips", recordId: tripId, viewLabel: "View trip" })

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
            <SelectInput key={subCountyId} {...p} name="originWardId" defaultValue={values.originWardId ?? ""} disabled={!subCountyId}>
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
        <FixedValue label="Destination" value={fixedSiteName} />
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

      <WeightInput label="Load weight (kg)" defaultValue={values.weightKg} error={errors.weightKg} />

      <ChoiceGroup
        name="weightMethod"
        label="Was it weighed or estimated?"
        error={errors.weightMethod}
        value={values.weightMethod}
        choices={WEIGHT_METHODS.map((m) => ({ value: m, label: WEIGHT_METHOD_LABELS[m] }))}
      />

      <NotesField defaultValue={values.notes} error={errors.notes} />

      {needsReason && <ReasonField defaultValue={values.reason} error={errors.reason} />}

      <RecordWarnings state={state} pending={pending} />
      <FieldErrorSummary state={state} />

      <FormButtons pending={pending} mode={mode} noun="trip" onCancel={onCancel} />
    </form>
  )
}
