/**
 * Sorting batches (SRT-01, SRT-02). Pure module: form, actions and tests share it.
 */
import { z } from "zod"
import { addDecimal, compareDecimal, isDecimal, ratio, toDecimal } from "@/lib/decimal"
import { repeatedMaterials } from "@/lib/records/lines"
import { parseBaseParams, readId, type BaseListParams, type RawParams } from "@/lib/records/list-params"
import { formatKg } from "@/lib/format"
import { optionalId, optionalText, RECORD_LIMITS, recordDate, requiredId, weightKg, weightMethod, WEIGHT_METHODS, type RecordWarning } from "@/lib/records/rules"

export const SORTING_FIELDS = ["sortDate", "siteId", "intakeLoadId", "residualKg", "residualMethod", "notes", "reason"] as const
/** Form names of the per-line arrays. */
export const SORTING_LINE_FIELDS = { materialId: "lineMaterial", weightKg: "lineKg", weightMethod: "lineMethod" } as const

const residualKg = z
  .string()
  .trim()
  .transform((v) => v.replace(/,/g, "").replace(/\s*kg$/i, "") || "0")
  .superRefine((v, ctx) => {
    if (!isDecimal(v)) return void ctx.addIssue({ code: "custom", message: "Enter a number, with at most 2 decimals. Enter 0 if nothing was rejected." })
    if (compareDecimal(v, 0) < 0) return void ctx.addIssue({ code: "custom", message: "Residual can't be negative." })
    if (compareDecimal(v, RECORD_LIMITS.sortingLineMaxKg) > 0) ctx.addIssue({ code: "custom", message: "That is more than 20,000 kg. Check the number." })
  })
  .transform((v) => (isDecimal(v) ? toDecimal(v) : v))

export const sortingLineSchema = z.object({
  materialId: requiredId("Choose the material."),
  weightKg: weightKg(RECORD_LIMITS.sortingLineMaxKg),
  weightMethod,
})

export const sortingSchema = (now: () => Date = () => new Date()) =>
  z
    .object({
      sortDate: recordDate("Date", now),
      siteId: requiredId("Choose the MRF."),
      intakeLoadId: optionalId("Choose an intake from the list."),
      residualKg,
      residualMethod: z
        .string()
        .trim()
        .transform((v) => (v === "" ? null : v))
        .refine((v) => v === null || (WEIGHT_METHODS as readonly string[]).includes(v), "Choose weighed or estimated."),
      notes: optionalText(1000, "Notes"),
      lines: z.array(sortingLineSchema).max(40, "At most 40 lines."),
    })
    .superRefine((v, ctx) => {
      // SRT-01: a batch records something: at least one material, or a residual.
      if (v.lines.length === 0 && compareDecimal(v.residualKg, 0) === 0) {
        ctx.addIssue({ code: "custom", path: ["lines"], message: "Add at least one material, or the residual weight." })
      }
      if (isDecimal(v.residualKg) && compareDecimal(v.residualKg, 0) > 0 && !v.residualMethod) {
        ctx.addIssue({ code: "custom", path: ["residualMethod"], message: "Choose whether the residual was weighed or estimated." })
      }
      for (const i of repeatedMaterials(v.lines)) {
        ctx.addIssue({ code: "custom", path: ["lines", i, "materialId"], message: "This material is already on another line. Add the weights together." })
      }
    })
    .transform((v) => ({
      ...v,
      residualMethod: compareDecimal(v.residualKg, 0) === 0 ? null : (v.residualMethod as (typeof WEIGHT_METHODS)[number]),
    }))

export type SortingInput = z.output<ReturnType<typeof sortingSchema>>

/** Recovered kg, and the recovery rate = recovered ÷ (recovered + residual). */
export function sortingSummary(lines: { weightKg: string }[], residual: string) {
  const recovered = lines.length ? addDecimal(...lines.map((l) => l.weightKg)) : "0.00"
  return { recovered, residual: toDecimal(residual), rate: ratio(recovered, addDecimal(recovered, residual)) }
}

/**
 * Sorting more than the linked intake weighed is allowed (estimates, moisture) but
 * usually means a typing error. One load may be sorted over several batches, so
 * otherBatchesKg is what other (not deleted) batches already sorted from it.
 */
export function overIntakeWarning(batchKg: string, otherBatchesKg: string, intakeKg: string): RecordWarning | null {
  const sorted = addDecimal(batchKg, otherBatchesKg)
  if (compareDecimal(sorted, intakeKg) <= 0) return null
  const others = compareDecimal(otherBatchesKg, "0") > 0 ? ` (with ${formatKg(otherBatchesKg)} already sorted from it in other batches)` : ""
  return {
    kind: "over_intake",
    message: `This batch sorts ${formatKg(batchKg)} (recovered + residual)${others}, more than the ${formatKg(intakeKg)} the linked intake received. Check the weights.`,
  }
}

export interface SortingListParams extends BaseListParams {
  materialId: string | null
}

export function parseSortingParams(params: RawParams): SortingListParams {
  return { ...parseBaseParams(params), materialId: readId(params, "material") }
}

export function sortingParamsToQuery(p: SortingListParams) {
  return { from: p.from, to: p.to, site: p.siteId, material: p.materialId, deleted: p.deleted }
}
