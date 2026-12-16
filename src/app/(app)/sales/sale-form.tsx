"use client"

import { useActionState, useState } from "react"
import { FormField, SelectInput, TextInput, controlClass } from "@/components/forms/form-field"
import { ChoiceGroup } from "@/components/records/choice-group"
import { FieldErrorSummary, FixedValue, FormButtons, NotesField, ReasonField, RecordWarnings, useRecordResult } from "@/components/records/form-parts"
import { CellError, LineList, RemoveLineButton, useLineRows } from "@/components/records/line-rows"
import { saveSale } from "@/lib/actions/sales"
import { addDecimal, isDecimal, multiplyDecimal } from "@/lib/decimal"
import { formatKes } from "@/lib/format"
import type { RecordFormState } from "@/lib/records/rules"
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS, PAYMENT_STATUS_LABELS, PAYMENT_STATUSES } from "@/lib/sales/definitions"
import { cn } from "@/lib/utils"

export interface SaleFormOptions {
  sites: { value: string; label: string }[]
  buyers: { value: string; label: string }[]
  materials: { value: string; label: string }[]
}

/** Sale (SAL-01). Totals shown here are a preview; the server computes the stored ones. */
export function SaleForm(props: {
  mode: "create" | "edit"
  saleId?: string
  defaults: Record<string, string>
  options: SaleFormOptions
  fixedSiteName: string | null
  needsReason: boolean
  today: string
}) {
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(saveSale.bind(null, props.saleId ?? null), undefined)
  const router = useRecordResult(state, { mode: props.mode, basePath: "/sales", recordId: props.saleId, viewLabel: "View sale" })
  const values = state?.ok ? { ...props.defaults, saleDate: state.values?.saleDate ?? "", lines: "" } : (state?.values ?? props.defaults)
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)
  return (
    <SaleFields
      key={formKey}
      {...props}
      state={state}
      formAction={formAction}
      pending={pending}
      values={values}
      onCancel={() => router.push(props.saleId ? `/sales/${props.saleId}` : "/sales")}
    />
  )
}

const BLANK = { materialId: "", weightKg: "", priceKesPerKg: "" }

function lineTotal(kg: string, price: string): string | null {
  const k = kg.replace(/,/g, "")
  const p = price.replace(/,/g, "")
  return isDecimal(k) && isDecimal(p) ? multiplyDecimal(k, p) : null
}

function SaleFields({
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
  options: SaleFormOptions
  fixedSiteName: string | null
  needsReason: boolean
  today: string
  mode: "create" | "edit"
  onCancel: () => void
}) {
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const [status, setStatus] = useState(values.paymentStatus ?? "")
  const { rows, add, remove, update } = useLineRows(values.lines, BLANK)
  const totals = rows.map((r) => lineTotal(r.weightKg, r.priceKesPerKg)).filter((t): t is string => t !== null)
  const total = totals.length ? addDecimal(...totals) : "0.00"

  return (
    <form action={formAction} noValidate className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="saleDate" label="Date" error={errors.saleDate}>
          {(p) => <TextInput {...p} name="saleDate" type="date" max={today} defaultValue={values.saleDate || today} />}
        </FormField>
        {fixedSiteName ? (
          <FixedValue label="Sold from" value={fixedSiteName} />
        ) : (
          <FormField id="siteId" label="Sold from" error={errors.siteId}>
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
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="buyerId" label="Buyer" error={errors.buyerId}>
          {(p) => (
            <SelectInput {...p} name="buyerId" defaultValue={values.buyerId ?? ""}>
              <option value="">Choose a buyer</option>
              {options.buyers.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
        <FormField id="referenceNo" label="Receipt, invoice or delivery note no." optional error={errors.referenceNo}>
          {(p) => <TextInput {...p} name="referenceNo" autoComplete="off" defaultValue={values.referenceNo ?? ""} />}
        </FormField>
      </div>

      <LineList
        label="Materials sold"
        error={errors.lines}
        onAdd={add}
        footer={<span className="text-callout font-medium tabular-nums">Total {formatKes(total)}</span>}
      >
        {rows.map((r, i) => {
          const t = lineTotal(r.weightKg, r.priceKesPerKg)
          return (
            <div key={r.key} className="grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_8rem_8rem_7rem_auto] sm:items-start">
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
                  <div className="relative">
                    <input
                      name="linePrice"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      aria-label={`Price per kg in KES, line ${i + 1}`}
                      aria-invalid={errors[`lines.${i}.priceKesPerKg`] ? true : undefined}
                      value={r.priceKesPerKg}
                      onChange={(e) => update(r.key, "priceKesPerKg", e.target.value)}
                      className={cn(controlClass, "pr-12 tabular-nums")}
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-footnote text-muted-foreground">/kg</span>
                  </div>
                  <CellError message={errors[`lines.${i}.priceKesPerKg`]} />
                </div>
                <div className="sm:col-start-5 sm:row-start-1">
                  <RemoveLineButton onClick={() => remove(r.key)} label={`Remove line ${i + 1}`} />
                </div>
              </div>
              <p className="text-right text-footnote text-muted-foreground tabular-nums sm:col-start-4 sm:row-start-1 sm:self-center sm:pt-2.5 sm:text-callout sm:text-foreground">
                {t ? formatKes(t) : "–"}
              </p>
            </div>
          )
        })}
      </LineList>

      <ChoiceGroup
        name="paymentStatus"
        label="Payment"
        value={values.paymentStatus}
        onChange={setStatus}
        error={errors.paymentStatus}
        choices={PAYMENT_STATUSES.map((s) => ({ value: s, label: PAYMENT_STATUS_LABELS[s] }))}
      />
      {status === "paid" && (
        <ChoiceGroup
          name="paymentMethod"
          label="Paid by"
          value={values.paymentMethod}
          error={errors.paymentMethod}
          choices={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))}
        />
      )}

      <NotesField defaultValue={values.notes} error={errors.notes} />
      {needsReason && <ReasonField defaultValue={values.reason} error={errors.reason} />}

      <RecordWarnings state={state} pending={pending} />
      <FieldErrorSummary state={state} />
      <FormButtons pending={pending} mode={mode} noun="sale" onCancel={onCancel} />
    </form>
  )
}
