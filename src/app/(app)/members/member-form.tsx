"use client"

import { useActionState, useState } from "react"
import { FormField, SelectInput, TextInput } from "@/components/forms/form-field"
import { ChoiceGroup } from "@/components/records/choice-group"
import { FieldErrorSummary, FormButtons, NotesField, useRecordResult } from "@/components/records/form-parts"
import { saveMember } from "@/lib/actions/members"
import { AGE_BANDS, DISABILITIES, DISABILITY_LABELS, MEMBER_STATUS_LABELS, MEMBER_STATUSES, SEX_LABELS, SEXES } from "@/lib/members/definitions"
import type { RecordFormState } from "@/lib/records/rules"
import { cn } from "@/lib/utils"

export interface MemberFormOptions {
  subCounties: { value: string; label: string }[]
  sites: { value: string; label: string }[]
  materials: { value: string; label: string; code: string }[]
}

/** Member register entry (MEM-01). Only the cooperative and system administrators reach this form. */
export function MemberForm(props: { mode: "create" | "edit"; memberId?: string; defaults: Record<string, string>; options: MemberFormOptions; today: string }) {
  const [state, formAction, pending] = useActionState<RecordFormState | undefined, FormData>(saveMember.bind(null, props.memberId ?? null), undefined)
  const router = useRecordResult(state, { mode: props.mode, basePath: "/members", recordId: props.memberId, viewLabel: "View member" })
  const values = state?.ok ? props.defaults : (state?.values ?? props.defaults)
  const formKey = state?.ok ? `saved-${state.id}` : JSON.stringify(state?.values ?? null)
  return (
    <MemberFields
      key={formKey}
      {...props}
      state={state}
      formAction={formAction}
      pending={pending}
      values={values}
      onCancel={() => router.push(props.memberId ? `/members/${props.memberId}` : "/members")}
    />
  )
}

function MemberFields({
  state,
  formAction,
  pending,
  values,
  options,
  today,
  mode,
  onCancel,
}: {
  state: RecordFormState | undefined
  formAction: (formData: FormData) => void
  pending: boolean
  values: Record<string, string>
  options: MemberFormOptions
  today: string
  mode: "create" | "edit"
  onCancel: () => void
}) {
  const errors = state?.ok ? {} : (state?.fieldErrors ?? {})
  const [consent, setConsent] = useState(values.consentGiven ?? "")
  let chosen: string[] = []
  try {
    chosen = JSON.parse(values.materialIds || "[]") as string[]
  } catch {
    chosen = []
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      <FormField id="fullName" label="Full name" error={errors.fullName}>
        {(p) => <TextInput {...p} name="fullName" autoComplete="off" defaultValue={values.fullName ?? ""} />}
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="nationalId" label="National ID number" optional error={errors.nationalId}>
          {(p) => <TextInput {...p} name="nationalId" autoComplete="off" defaultValue={values.nationalId ?? ""} />}
        </FormField>
        <FormField id="phone" label="Phone" optional error={errors.phone}>
          {(p) => <TextInput {...p} name="phone" type="tel" autoComplete="off" placeholder="0712 345 678" defaultValue={values.phone ?? ""} />}
        </FormField>
      </div>

      <ChoiceGroup name="sex" label="Sex" value={values.sex} error={errors.sex} choices={SEXES.map((s) => ({ value: s, label: SEX_LABELS[s] }))} />
      <ChoiceGroup name="ageBand" label="Age band" value={values.ageBand} error={errors.ageBand} choices={AGE_BANDS.map((a) => ({ value: a, label: a }))} />
      <FormField
        id="disability"
        label="Difficulty seeing, hearing, walking, remembering, self-care or communicating"
        hint="Washington Group question. Ask it as written; record the biggest difficulty."
        error={errors.disability}
      >
        {(p) => (
          <SelectInput {...p} name="disability" defaultValue={values.disability ?? ""}>
            <option value="">Choose the answer</option>
            {DISABILITIES.map((d) => (
              <option key={d} value={d}>
                {DISABILITY_LABELS[d]}
              </option>
            ))}
          </SelectInput>
        )}
      </FormField>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="subCountyId" label="Sub-county" error={errors.subCountyId}>
          {(p) => (
            <SelectInput {...p} name="subCountyId" defaultValue={values.subCountyId ?? ""}>
              <option value="">Choose a sub-county</option>
              {options.subCounties.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
        <FormField id="mainSiteId" label="Main site" error={errors.mainSiteId}>
          {(p) => (
            <SelectInput {...p} name="mainSiteId" defaultValue={values.mainSiteId ?? ""}>
              <option value="">Choose a site</option>
              {options.sites.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </SelectInput>
          )}
        </FormField>
      </div>

      <fieldset className="space-y-1.5">
        <legend className="mb-1.5 text-subhead font-medium">
          Materials collected <span className="font-normal text-muted-foreground">(optional)</span>
        </legend>
        <div className={cn("grid grid-cols-2 gap-2 sm:grid-cols-3", errors.materialIds && "rounded-md ring-1 ring-destructive")}>
          {options.materials.map((m) => (
            <label key={m.value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-callout has-checked:border-foreground sm:min-h-10">
              <input type="checkbox" name="materialIds" value={m.value} defaultChecked={chosen.includes(m.value)} className="size-4 accent-foreground" />
              {m.label}
            </label>
          ))}
        </div>
        {errors.materialIds && <p className="text-footnote text-destructive">{errors.materialIds}</p>}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="dateJoined" label="Date joined" error={errors.dateJoined}>
          {(p) => <TextInput {...p} name="dateJoined" type="date" max={today} defaultValue={values.dateJoined || today} />}
        </FormField>
      </div>
      <ChoiceGroup
        name="status"
        label="Status"
        value={values.status || "active"}
        error={errors.status}
        choices={MEMBER_STATUSES.map((s) => ({ value: s, label: MEMBER_STATUS_LABELS[s] }))}
      />

      <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
        <ChoiceGroup
          name="consentGiven"
          label="Consent recorded?"
          value={values.consentGiven}
          onChange={setConsent}
          error={errors.consentGiven}
          choices={[
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
        />
        {consent === "yes" ? (
          <FormField id="consentDate" label="Date consent was given" error={errors.consentDate}>
            {(p) => <TextInput {...p} name="consentDate" type="date" max={today} defaultValue={values.consentDate ?? ""} />}
          </FormField>
        ) : (
          <p className="text-footnote text-muted-foreground">Without consent, no deliveries can be recorded for this member (Data Protection Act 2019).</p>
        )}
      </div>

      <NotesField defaultValue={values.notes} error={errors.notes} />
      <FieldErrorSummary state={state} />
      <FormButtons pending={pending} mode={mode} noun="member" onCancel={onCancel} />
    </form>
  )
}
