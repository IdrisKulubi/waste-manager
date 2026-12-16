"use client"

import { useActionState, useState } from "react"
import { FormField, SelectInput, TextInput, controlClass } from "@/components/forms/form-field"
import { FieldErrorSummary, FixedValue, FormButtons, NotesField, ReasonField, RecordWarnings, useRecordResult } from "@/components/records/form-parts"
import { CellError, LineList, RemoveLineButton, useLineRows } from "@/components/records/line-rows"
import { SearchPicker } from "@/components/records/search-picker"
import { saveDelivery } from "@/lib/actions/deliveries"
import { addDecimal, isDecimal, multiplyDecimal } from "@/lib/decimal"
import { formatKes, formatKg } from "@/lib/format"
import { WEIGHT_METHOD_LABELS, WEIGHT_METHODS, type RecordFormState } from "@/lib/records/rules"
import { cn } from "@/lib/utils"

export interface DeliveryFormOptions {
  sites: { value: string; label: string }[]
  members: { value: string; label: string }[]
  materials: { value: string; label: string }[]
  intakes: { value: string; label: string; siteId: string }[]
}

/** Member delivery (DEL-01/02): one member, one row per material. Values shown are a preview. */
export function DeliveryForm(props: {
  mode: "create" | "edit"
  deliveryId?: string
  defaults: Record<string, string>
  options: DeliveryFormOptions
  fixedSiteId: string | null
  fixedSiteName: string | null
  needsReason: boolean
  today: string
}) {
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(saveDelivery.bind(null, props.deliveryId ?? null), undefined)
  const router = useRecordResult(state, { mode: props.mode, basePath: "/deliveries", recordId: props.deliveryId, viewLabel: "View delivery" })
  // After a save, keep date and site for the next member at the same weighing.
  const values = state?.ok
    ? { ...props.defaults, deliveryDate: state.values?.deliveryDate ?? "", siteId: props.defaults.siteId ?? "", lines: "" }
    : (state?.values ?? props.defaults)
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)
  return (
    <DeliveryFields
      key={formKey}
      {...props}
      state={state}
      formAction={formAction}
      pending={pending}
      values={values}
      onCancel={() => router.push(props.deliveryId ? `/deliveries/${props.deliveryId}` : "/deliveries")}
    />
  )
}

const BLANK = { materialId: "", weightKg: "", weightMethod: "", rateKesPerKg: "" }

function preview(kg: string, rate: string) {
  const k = kg.replace(/,/g, "")
  const r = rate.replace(/,/g, "")
  return isDecimal(k) && isDecimal(r) ? multiplyDecimal(k, r) : null
}

function DeliveryFields({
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
  options: DeliveryFormOptions
  fixedSiteId: string | null
  fixedSiteName: string | null
  needsReason: boolean
  today: string
  mode: "create" | "edit"
  onCancel: () => void
}) {
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const [siteId, setSiteId] = useState(fixedSiteId ?? values.siteId ?? "")
  const { rows, add, remove, update } = useLineRows(values.lines, BLANK)
  const intakes = options.intakes.filter((i) => i.siteId === siteId)
  const kgs = rows.map((r) => r.weightKg.replace(/,/g, "")).filter(isDecimal)
  const totalKg = kgs.length ? addDecimal(...kgs) : "0.00"
  const valuesKes = rows.map((r) => preview(r.weightKg, r.rateKesPerKg)).filter((v): v is string => v !== null)

  return (
    <form action={formAction} noValidate className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="deliveryDate" label="Date" error={errors.deliveryDate}>
          {(p) => <TextInput {...p} name="deliveryDate" type="date" max={today} defaultValue={values.deliveryDate || today} />}
        </FormField>
        {fixedSiteName ? (
          <FixedValue label="Site" value={fixedSiteName} />
        ) : (
          <FormField id="siteId" label="Site" error={errors.siteId}>
            {(p) => (
              <SelectInput {...p} name="siteId" defaultValue={values.siteId ?? ""} onChange={(e) => setSiteId(e.target.value)}>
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
      </div>

      <SearchPicker
        name="memberId"
        label="Member"
        options={options.members}
        defaultValue={values.memberId}
        error={errors.memberId}
        hint={options.members.length === 0 ? "No active members with consent yet. Ask the cooperative administrator." : "Only active members with consent recorded are listed."}
      />

      <LineList
        label={mode === "edit" ? "Material" : "Materials delivered"}
        error={errors.lines}
        onAdd={mode === "edit" ? undefined : add}
        footer={
          <span className="text-footnote text-muted-foreground tabular-nums">
            {formatKg(totalKg)}
            {valuesKes.length > 0 && ` · ${formatKes(addDecimal(...valuesKes))}`}
          </span>
        }
      >
        {rows.map((r, i) => {
          const v = preview(r.weightKg, r.rateKesPerKg)
          return (
            <div key={r.key} className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_7.5rem_8.5rem_7.5rem_auto] sm:items-start">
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
              <div className="grid grid-cols-2 gap-2 sm:contents">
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
              </div>
              <div className="grid grid-cols-[1fr_auto] items-start gap-2 sm:contents">
                <div>
                  <div className="relative">
                    <input
                      name="lineRate"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Rate"
                      aria-label={`Rate per kg in KES (optional), line ${i + 1}`}
                      aria-invalid={errors[`lines.${i}.rateKesPerKg`] ? true : undefined}
                      value={r.rateKesPerKg}
                      onChange={(e) => update(r.key, "rateKesPerKg", e.target.value)}
                      className={cn(controlClass, "pr-10 tabular-nums")}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-footnote text-muted-foreground">/kg</span>
                  </div>
                  <CellError message={errors[`lines.${i}.rateKesPerKg`]} />
                  {v && <p className="mt-1 text-footnote text-muted-foreground tabular-nums">= {formatKes(v)}</p>}
                </div>
                {mode === "create" && <RemoveLineButton onClick={() => remove(r.key)} label={`Remove line ${i + 1}`} />}
              </div>
            </div>
          )
        })}
      </LineList>
      <p className="-mt-3 text-footnote text-muted-foreground">Rate per kg is optional; the value is worked out from it.</p>

      <FormField id="intakeLoadId" label="Part of intake load" optional error={errors.intakeLoadId}>
        {(p) => (
          <SelectInput key={siteId} {...p} name="intakeLoadId" defaultValue={values.intakeLoadId ?? ""} disabled={!siteId}>
            <option value="">Not linked</option>
            {intakes.map((i) => (
              <option key={i.value} value={i.value}>
                {i.label}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>

      <NotesField defaultValue={values.notes} error={errors.notes} />
      {needsReason && <ReasonField defaultValue={values.reason} error={errors.reason} />}

      <RecordWarnings state={state} pending={pending} />
      <FieldErrorSummary state={state} />
      <FormButtons pending={pending} mode={mode} noun="delivery" onCancel={onCancel} />
    </form>
  )
}
