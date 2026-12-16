"use client"

import { useActionState } from "react"
import { FormField, TextInput } from "@/components/forms/form-field"
import { ChoiceGroup } from "@/components/records/choice-group"
import { FieldErrorSummary, FormButtons, NotesField, ReasonField, RecordWarnings, useRecordResult } from "@/components/records/form-parts"
import { SearchPicker } from "@/components/records/search-picker"
import { savePayment } from "@/lib/actions/payments"
import type { RecordFormState } from "@/lib/records/rules"
import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from "@/lib/sales/definitions"

/** Payment to a member (MEM-04). A record only; no money moves. */
export function PaymentForm(props: {
  mode: "create" | "edit"
  paymentId?: string
  defaults: Record<string, string>
  members: { value: string; label: string }[]
  needsReason: boolean
  today: string
}) {
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(savePayment.bind(null, props.paymentId ?? null), undefined)
  const router = useRecordResult(state, { mode: props.mode, basePath: "/payments", recordId: props.paymentId, viewLabel: "View payment" })
  const values = state?.ok ? { ...props.defaults, paymentDate: state.values?.paymentDate ?? "" } : (state?.values ?? props.defaults)
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)

  return (
    <form key={formKey} action={formAction} noValidate className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="paymentDate" label="Date paid" error={errors.paymentDate}>
          {(p) => <TextInput {...p} name="paymentDate" type="date" max={props.today} defaultValue={values.paymentDate || props.today} />}
        </FormField>
        <FormField id="amountKes" label="Amount (KES)" error={errors.amountKes}>
          {(p) => <TextInput {...p} name="amountKes" inputMode="decimal" autoComplete="off" className="tabular-nums" defaultValue={values.amountKes ?? ""} />}
        </FormField>
      </div>
      <SearchPicker name="memberId" label="Member" options={props.members} defaultValue={values.memberId} error={errors.memberId} />
      <ChoiceGroup
        name="method"
        label="Paid by"
        value={values.method}
        error={errors.method}
        choices={PAYMENT_METHODS.map((m) => ({ value: m, label: PAYMENT_METHOD_LABELS[m] }))}
      />
      <FormField id="reference" label="Reference (M-Pesa code, receipt no.)" optional error={errors.reference}>
        {(p) => <TextInput {...p} name="reference" autoComplete="off" defaultValue={values.reference ?? ""} />}
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="periodStart" label="Period from" optional error={errors.periodStart}>
          {(p) => <TextInput {...p} name="periodStart" type="date" defaultValue={values.periodStart ?? ""} />}
        </FormField>
        <FormField id="periodEnd" label="Period to" optional error={errors.periodEnd}>
          {(p) => <TextInput {...p} name="periodEnd" type="date" defaultValue={values.periodEnd ?? ""} />}
        </FormField>
      </div>
      <NotesField defaultValue={values.notes} error={errors.notes} />
      {props.needsReason && <ReasonField defaultValue={values.reason} error={errors.reason} />}
      <RecordWarnings state={state} pending={pending} />
      <FieldErrorSummary state={state} />
      <FormButtons pending={pending} mode={props.mode} noun="payment" onCancel={() => router.push(props.paymentId ? `/payments/${props.paymentId}` : "/payments")} />
    </form>
  )
}
