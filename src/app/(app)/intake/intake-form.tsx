"use client"

import { useActionState, useState } from "react"
import { FormField, SelectInput, TextInput } from "@/components/forms/form-field"
import { ChoiceGroup } from "@/components/records/choice-group"
import { FieldErrorSummary, FixedValue, FormButtons, NotesField, ReasonField, RecordWarnings, WeightInput, useRecordResult } from "@/components/records/form-parts"
import { saveIntake } from "@/lib/actions/intake"
import { INTAKE_ROUTE_LABELS, INTAKE_ROUTES, INTAKE_SOURCE_LABELS, INTAKE_SOURCES } from "@/lib/intake/definitions"
import type { TripOption } from "@/lib/intake/queries"
import { WEIGHT_METHOD_LABELS, WEIGHT_METHODS, type RecordFormState } from "@/lib/records/rules"

export interface IntakeFormOptions {
  mrfs: { value: string; label: string }[]
  dumpsites: { value: string; label: string }[]
  trips: TripOption[]
}

/**
 * MRF intake (INT-01). Route A can link a truck trip to this MRF; picking one
 * pre-fills date, time, weight and method, which stay editable (INT-02).
 * Route B asks for the dumpsite the load came from (§7.1).
 */
export function IntakeForm({
  mode,
  intakeId,
  defaults,
  options,
  fixedSiteId,
  fixedSiteName,
  needsReason,
  today,
}: {
  mode: "create" | "edit"
  intakeId?: string
  defaults: Record<string, string>
  options: IntakeFormOptions
  fixedSiteId: string | null
  fixedSiteName: string | null
  needsReason: boolean
  today: string
}) {
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(saveIntake.bind(null, intakeId ?? null), undefined)
  const router = useRecordResult(state, { mode, basePath: "/intake", recordId: intakeId, viewLabel: "View intake" })
  const values = state?.ok ? { ...defaults, intakeDate: state.values?.intakeDate ?? "" } : (state?.values ?? defaults)
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)

  return (
    <IntakeFields
      key={formKey}
      {...{ state, formAction, pending, values, options, fixedSiteId, fixedSiteName, needsReason, today, mode }}
      onCancel={() => router.push(intakeId ? `/intake/${intakeId}` : "/intake")}
    />
  )
}

function IntakeFields({
  state,
  formAction,
  pending,
  values,
  options,
  fixedSiteId,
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
  options: IntakeFormOptions
  fixedSiteId: string | null
  fixedSiteName: string | null
  needsReason: boolean
  today: string
  mode: "create" | "edit"
  onCancel: () => void
}) {
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const [route, setRoute] = useState(values.route ?? "A")
  const [source, setSource] = useState(values.sourceType ?? "truck_trip")
  const [siteId, setSiteId] = useState(fixedSiteId ?? values.siteId ?? "")
  // Pre-fill from the chosen trip: re-keying these fields gives them new defaults.
  const [prefill, setPrefill] = useState<{ n: number; date?: string; time?: string; weightKg?: string; weightMethod?: string }>({ n: 0 })

  const trips = options.trips.filter((t) => t.siteId === siteId)
  const pick = (id: string) => {
    const t = options.trips.find((x) => x.value === id)
    if (t) setPrefill((p) => ({ n: p.n + 1, date: t.tripDate, time: t.arrivalTime, weightKg: t.weightKg, weightMethod: t.weightMethod }))
  }
  const v = (k: "date" | "time" | "weightKg" | "weightMethod", fallback: string | undefined) => (prefill.n > 0 ? prefill[k] : fallback) ?? ""

  return (
    <form action={formAction} noValidate className="space-y-5">
      {fixedSiteName ? (
        <FixedValue label="Received at" value={fixedSiteName} />
      ) : (
        <FormField id="siteId" label="Received at (MRF)" error={errors.siteId}>
          {(p) => (
            <SelectInput {...p} name="siteId" defaultValue={values.siteId ?? ""} onChange={(e) => setSiteId(e.target.value)}>
              <option value="">Choose an MRF</option>
              {options.mrfs.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      )}

      <ChoiceGroup
        name="route"
        label="Route"
        value={route}
        onChange={(r) => {
          setRoute(r)
          // Route B loads rarely come on a truck trip to the MRF: don't leave that pre-selected.
          if (r === "B" && source === "truck_trip") setSource("member_delivery")
        }}
        error={errors.route}
        choices={INTAKE_ROUTES.map((r) => ({ value: r, label: INTAKE_ROUTE_LABELS[r] }))}
      />

      <ChoiceGroup
        key={`source-${route}`}
        name="sourceType"
        label="Came on"
        value={source}
        onChange={setSource}
        error={errors.sourceType}
        choices={INTAKE_SOURCES.map((s) => ({ value: s, label: INTAKE_SOURCE_LABELS[s] }))}
      />

      {source === "truck_trip" && (
        <FormField
          id="truckTripId"
          label="Truck trip"
          error={errors.truckTripId}
          hint={siteId ? (trips.length ? "Trips to this MRF in the last 14 days that aren't linked yet. Picking one fills in the weight." : "No unlinked trips to this MRF in the last 14 days. Record the trip first.") : "Choose the MRF first."}
        >
          {(p) => (
            <SelectInput {...p} key={siteId} name="truckTripId" defaultValue={values.truckTripId ?? ""} onChange={(e) => pick(e.target.value)} disabled={!siteId}>
              <option value="">Choose a trip</option>
              {trips.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      )}

      {route === "B" && (
        <FormField id="originSiteId" label="Came from (dumpsite)" error={errors.originSiteId}>
          {(p) => (
            <SelectInput {...p} name="originSiteId" defaultValue={values.originSiteId ?? ""}>
              <option value="">Choose a dumpsite</option>
              {options.dumpsites.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      )}

      <div key={`when-${prefill.n}`} className="grid grid-cols-2 gap-3">
        <FormField id="intakeDate" label="Date" error={errors.intakeDate}>
          {(p) => <TextInput {...p} name="intakeDate" type="date" max={today} defaultValue={v("date", values.intakeDate) || today} />}
        </FormField>
        <FormField id="intakeTime" label="Time" error={errors.intakeTime}>
          {(p) => <TextInput {...p} name="intakeTime" type="time" defaultValue={v("time", values.intakeTime?.slice(0, 5))} />}
        </FormField>
      </div>

      <div key={`weight-${prefill.n}`} className="space-y-5">
        <WeightInput defaultValue={v("weightKg", values.weightKg)} error={errors.weightKg} hint={prefill.n > 0 ? "From the truck trip. Change it if the MRF weighed a different amount." : undefined} />
        <ChoiceGroup
          name="weightMethod"
          label="Was it weighed or estimated?"
          error={errors.weightMethod}
          value={v("weightMethod", values.weightMethod)}
          choices={WEIGHT_METHODS.map((m) => ({ value: m, label: WEIGHT_METHOD_LABELS[m] }))}
        />
      </div>

      <NotesField defaultValue={values.notes} error={errors.notes} />
      {needsReason && <ReasonField defaultValue={values.reason} error={errors.reason} />}

      <RecordWarnings state={state} pending={pending} />
      <FieldErrorSummary state={state} />
      <FormButtons pending={pending} mode={mode} noun="intake" onCancel={onCancel} />
    </form>
  )
}
