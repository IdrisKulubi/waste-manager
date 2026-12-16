"use client"

import { useActionState, useState } from "react"
import { FormField, SelectInput, TextInput, controlClass } from "@/components/forms/form-field"
import { ChoiceGroup } from "@/components/records/choice-group"
import { FieldErrorSummary, FixedValue, FormButtons, NotesField, ReasonField, RecordWarnings, WeightInput, useRecordResult } from "@/components/records/form-parts"
import { CellError, LineList, RemoveLineButton, useLineRows } from "@/components/records/line-rows"
import { saveSorting } from "@/lib/actions/sorting"
import { addDecimal, isDecimal, ratio } from "@/lib/decimal"
import { formatKg, formatPct } from "@/lib/format"
import { WEIGHT_METHOD_LABELS, WEIGHT_METHODS, type RecordFormState } from "@/lib/records/rules"
import { cn } from "@/lib/utils"

export interface SortingFormOptions {
  mrfs: { value: string; label: string }[]
  materials: { value: string; label: string }[]
  intakes: { value: string; label: string; siteId: string }[]
}

/**
 * Sorting batch (SRT-01): one line per material with kg and weighed/estimated,
 * the residual rejected, and an optional link to the intake load that was sorted.
 */
export function SortingForm(props: {
  mode: "create" | "edit"
  batchId?: string
  defaults: Record<string, string>
  options: SortingFormOptions
  fixedSiteId: string | null
  fixedSiteName: string | null
  needsReason: boolean
  today: string
}) {
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(saveSorting.bind(null, props.batchId ?? null), undefined)
  const router = useRecordResult(state, { mode: props.mode, basePath: "/sorting", recordId: props.batchId, viewLabel: "View batch" })
  const values = state?.ok ? { ...props.defaults, sortDate: state.values?.sortDate ?? "", lines: "" } : (state?.values ?? props.defaults)
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)
  return (
    <SortingFields
      key={formKey}
      {...props}
      state={state}
      formAction={formAction}
      pending={pending}
      values={values}
      onCancel={() => router.push(props.batchId ? `/sorting/${props.batchId}` : "/sorting")}
    />
  )
}

const BLANK = { materialId: "", weightKg: "", weightMethod: "" }

function SortingFields({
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
  options: SortingFormOptions
  fixedSiteId: string | null
  fixedSiteName: string | null
  needsReason: boolean
  today: string
  mode: "create" | "edit"
  onCancel: () => void
}) {
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const [siteId, setSiteId] = useState(fixedSiteId ?? values.siteId ?? "")
  const [residual, setResidual] = useState(values.residualKg ?? "")
  const { rows, add, remove, update } = useLineRows(values.lines, BLANK)
  const intakes = options.intakes.filter((i) => i.siteId === siteId)

  // Preview only; the server recomputes.
  const kgs = rows.map((r) => r.weightKg.replace(/,/g, "")).filter(isDecimal)
  const recovered = kgs.length ? addDecimal(...kgs) : "0.00"
  const res = isDecimal(residual.replace(/,/g, "") || "0") ? residual.replace(/,/g, "") || "0" : "0"
  const rate = ratio(recovered, addDecimal(recovered, res))

  return (
    <form action={formAction} noValidate className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="sortDate" label="Date" error={errors.sortDate}>
          {(p) => <TextInput {...p} name="sortDate" type="date" max={today} defaultValue={values.sortDate || today} />}
        </FormField>
        {fixedSiteName ? (
          <FixedValue label="MRF" value={fixedSiteName} />
        ) : (
          <FormField id="siteId" label="MRF" error={errors.siteId}>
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
      </div>

      <FormField id="intakeLoadId" label="Intake load sorted" optional hint={siteId && !intakes.length ? "No intakes at this MRF in the last 14 days." : undefined} error={errors.intakeLoadId}>
        {(p) => (
          <SelectInput {...p} key={siteId} name="intakeLoadId" defaultValue={values.intakeLoadId ?? ""} disabled={!siteId}>
            <option value="">Not linked</option>
            {intakes.map((i) => (
              <option key={i.value} value={i.value}>
                {i.label}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>

      <LineList
        label="Materials recovered"
        error={errors.lines}
        onAdd={add}
        footer={<span className="text-footnote text-muted-foreground tabular-nums">Recovered {formatKg(recovered)}</span>}
      >
        {rows.map((r, i) => (
          <div key={r.key} className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_9rem_9rem_auto] sm:items-start">
            <div>
              <select
                name="lineMaterial"
                aria-label={`Material, line ${i + 1}`}
                aria-invalid={errors[`lines.${i}.materialId`] ? true : undefined}
                value={r.materialId}
                onChange={(e) => update(r.key, "materialId", e.target.value)}
                className={cn(controlClass, "appearance-auto pr-2")}
              >
                <option value="">Choose a material</option>
                {options.materials.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <CellError message={errors[`lines.${i}.materialId`]} />
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:contents">
              <div>
                <div className="relative">
                  <input
                    name="lineKg"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    aria-label={`Kg, line ${i + 1}`}
                    aria-invalid={errors[`lines.${i}.weightKg`] ? true : undefined}
                    value={r.weightKg}
                    onChange={(e) => update(r.key, "weightKg", e.target.value)}
                    className={cn(controlClass, "pr-9 tabular-nums")}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-footnote text-muted-foreground">kg</span>
                </div>
                <CellError message={errors[`lines.${i}.weightKg`]} />
              </div>
              <div>
                <select
                  name="lineMethod"
                  aria-label={`Weighed or estimated, line ${i + 1}`}
                  aria-invalid={errors[`lines.${i}.weightMethod`] ? true : undefined}
                  value={r.weightMethod}
                  onChange={(e) => update(r.key, "weightMethod", e.target.value)}
                  className={cn(controlClass, "appearance-auto pr-2")}
                >
                  <option value="">Weighed?</option>
                  {WEIGHT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {WEIGHT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
                <CellError message={errors[`lines.${i}.weightMethod`]} />
              </div>
              <RemoveLineButton onClick={() => remove(r.key)} label={`Remove line ${i + 1}`} />
            </div>
          </div>
        ))}
      </LineList>

      <div className="grid gap-3 sm:grid-cols-2">
        <div onChange={(e) => setResidual((e.target as HTMLInputElement).value)}>
          <WeightInput id="residualKg" label="Residual rejected (kg)" defaultValue={values.residualKg} error={errors.residualKg} hint="Enter 0 if nothing was rejected." />
        </div>
        <ChoiceGroup
          name="residualMethod"
          label="Residual weighed or estimated?"
          value={values.residualMethod}
          error={errors.residualMethod}
          choices={WEIGHT_METHODS.map((m) => ({ value: m, label: WEIGHT_METHOD_LABELS[m] }))}
        />
      </div>

      <p className="text-footnote text-muted-foreground tabular-nums">
        Recovered {formatKg(recovered)} · residual {formatKg(res)}
        {rate !== null && ` · recovery rate ${formatPct(rate)}`}
      </p>

      <NotesField defaultValue={values.notes} error={errors.notes} />
      {needsReason && <ReasonField defaultValue={values.reason} error={errors.reason} />}

      <RecordWarnings state={state} pending={pending} />
      <FieldErrorSummary state={state} />
      <FormButtons pending={pending} mode={mode} noun="batch" onCancel={onCancel} />
    </form>
  )
}
