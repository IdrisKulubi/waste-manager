"use client"

import { useActionState, useState } from "react"
import { FormField, SelectInput, TextInput } from "@/components/forms/form-field"
import { ChoiceGroup } from "@/components/records/choice-group"
import { FieldErrorSummary, FixedValue, FormButtons, NotesField, ReasonField, RecordWarnings, WeightInput, useRecordResult } from "@/components/records/form-parts"
import { saveDisposal } from "@/lib/actions/disposal"
import { DISPOSAL_SOURCE_LABELS, DISPOSAL_SOURCES } from "@/lib/disposal/definitions"
import type { TripOption } from "@/lib/intake/queries"
import { WEIGHT_METHOD_LABELS, WEIGHT_METHODS, type RecordFormState } from "@/lib/records/rules"

export interface DisposalFormOptions {
  sites: { value: string; label: string }[]
  dumpsites: { value: string; label: string }[]
  trips: TripOption[]
}

/** Disposal (DSP-01): dumpsite only; an optional truck trip to that dumpsite pre-fills the weight. */
export function DisposalForm({
  mode,
  disposalId,
  defaults,
  options,
  fixedSiteName,
  needsReason,
  today,
}: {
  mode: "create" | "edit"
  disposalId?: string
  defaults: Record<string, string>
  options: DisposalFormOptions
  fixedSiteName: string | null
  needsReason: boolean
  today: string
}) {
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(saveDisposal.bind(null, disposalId ?? null), undefined)
  const router = useRecordResult(state, { mode, basePath: "/disposal", recordId: disposalId, viewLabel: "View disposal" })
  const values = state?.ok ? { ...defaults, disposalDate: state.values?.disposalDate ?? "" } : (state?.values ?? defaults)
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)

  return (
    <DisposalFields
      key={formKey}
      {...{ state, formAction, pending, values, options, fixedSiteName, needsReason, today, mode }}
      onCancel={() => router.push(disposalId ? `/disposal/${disposalId}` : "/disposal")}
    />
  )
}

function DisposalFields({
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
  options: DisposalFormOptions
  fixedSiteName: string | null
  needsReason: boolean
  today: string
  mode: "create" | "edit"
  onCancel: () => void
}) {
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const [dumpsiteId, setDumpsiteId] = useState(values.disposalSiteId ?? "")
  const [prefill, setPrefill] = useState<{ n: number; weightKg?: string; weightMethod?: string; date?: string }>({ n: 0 })
  const trips = options.trips.filter((t) => t.siteId === dumpsiteId)
  const pick = (id: string) => {
    const t = options.trips.find((x) => x.value === id)
    if (t) setPrefill((p) => ({ n: p.n + 1, weightKg: t.weightKg, weightMethod: t.weightMethod, date: t.tripDate }))
  }
  const v = (k: "weightKg" | "weightMethod" | "date", fallback: string | undefined) => (prefill.n > 0 ? prefill[k] : fallback) ?? ""

  return (
    <form action={formAction} noValidate className="space-y-5">
      {fixedSiteName ? (
        <FixedValue label="From site" value={fixedSiteName} />
      ) : (
        <FormField id="siteId" label="From site" hint="The site this waste came from or is recorded for, e.g. the MRF for MRF residual." error={errors.siteId}>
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

      <FormField id="disposalSiteId" label="Dumpsite" error={errors.disposalSiteId}>
        {(p) => (
          <SelectInput {...p} name="disposalSiteId" defaultValue={values.disposalSiteId ?? ""} onChange={(e) => setDumpsiteId(e.target.value)}>
            <option value="">Choose a dumpsite</option>
            {options.dumpsites.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>

      <ChoiceGroup
        name="source"
        label="What was disposed"
        value={values.source}
        error={errors.source}
        choices={DISPOSAL_SOURCES.map((s) => ({ value: s, label: DISPOSAL_SOURCE_LABELS[s] }))}
      />

      {trips.length > 0 && (
        <FormField id="truckTripId" label="Truck trip" optional hint="Trips to this dumpsite in the last 14 days. Picking one fills in the weight." error={errors.truckTripId}>
          {(p) => (
            <SelectInput {...p} key={dumpsiteId} name="truckTripId" defaultValue={values.truckTripId ?? ""} onChange={(e) => pick(e.target.value)}>
              <option value="">No trip</option>
              {trips.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      )}

      <div key={`p-${prefill.n}`} className="space-y-5">
        <FormField id="disposalDate" label="Date" error={errors.disposalDate}>
          {(p) => <TextInput {...p} name="disposalDate" type="date" max={today} defaultValue={v("date", values.disposalDate) || today} />}
        </FormField>
        <WeightInput defaultValue={v("weightKg", values.weightKg)} error={errors.weightKg} />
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
      <FormButtons pending={pending} mode={mode} noun="disposal" onCancel={onCancel} />
    </form>
  )
}
