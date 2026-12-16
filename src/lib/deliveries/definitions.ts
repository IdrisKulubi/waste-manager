/**
 * Member deliveries (DEL-01..03; §7.1 member must be active; §7.3 duplicates;
 * §12.3 consent). Pure module. One submit may hold several materials for one
 * member (DEL-02); each line is saved as its own delivery row.
 */
import { z } from "zod"
import { addDecimal, compareDecimal, isDecimal, multiplyDecimal, toDecimal } from "@/lib/decimal"
import { formatKg } from "@/lib/format"
import { repeatedMaterials } from "@/lib/records/lines"
import { parseBaseParams, readId, type BaseListParams, type RawParams } from "@/lib/records/list-params"
import { optionalId, optionalText, RECORD_LIMITS, recordDate, requiredId, weightKg, weightMethod, type RecordWarning } from "@/lib/records/rules"

export const DELIVERY_FIELDS = ["deliveryDate", "siteId", "memberId", "intakeLoadId", "notes", "reason"] as const
export const DELIVERY_LINE_FIELDS = { materialId: "lineMaterial", weightKg: "lineKg", weightMethod: "lineMethod", rateKesPerKg: "lineRate" } as const

/** Optional rate per kg (KES): blank = no rate; otherwise > 0. */
const rate = z
  .string()
  .trim()
  .transform((v) => v.replace(/,/g, "").replace(/^KES\s*/i, ""))
  .superRefine((v, ctx) => {
    if (v === "") return
    if (!isDecimal(v)) return void ctx.addIssue({ code: "custom", message: "Enter a number, with at most 2 decimals." })
    if (compareDecimal(v, 0) <= 0) return void ctx.addIssue({ code: "custom", message: "The rate must be more than 0, or leave it blank." })
    if (compareDecimal(v, RECORD_LIMITS.salePriceMaxKes) > 0) ctx.addIssue({ code: "custom", message: "That rate is far too high. Check the number." })
  })
  .transform((v) => (v === "" ? null : isDecimal(v) ? toDecimal(v) : v))

export const deliveryLineSchema = z.object({
  materialId: requiredId("Choose the material."),
  weightKg: weightKg(RECORD_LIMITS.memberDeliveryMaxKg),
  weightMethod,
  rateKesPerKg: rate,
})

export const deliverySchema = (now: () => Date = () => new Date(), maxLines = 20) =>
  z
    .object({
      deliveryDate: recordDate("Date", now),
      siteId: requiredId("Choose the site."),
      memberId: requiredId("Choose the member."),
      intakeLoadId: optionalId("Choose an intake from the list."),
      notes: optionalText(1000, "Notes"),
      lines: z.array(deliveryLineSchema).min(1, "Add at least one material.").max(maxLines, `At most ${maxLines} lines.`),
    })
    .superRefine((v, ctx) => {
      for (const i of repeatedMaterials(v.lines)) {
        ctx.addIssue({ code: "custom", path: ["lines", i, "materialId"], message: "This material is already on another line. Add the weights together." })
      }
    })

export type DeliveryInput = z.output<ReturnType<typeof deliverySchema>>

/** Value = kg × rate (rounded to cents), or null when there is no rate. Never from the browser. */
export function deliveryValue(weightKgValue: string, rateKesPerKg: string | null): string | null {
  return rateKesPerKg === null ? null : multiplyDecimal(weightKgValue, rateKesPerKg)
}

export function deliveryTotals(lines: { weightKg: string; rateKesPerKg: string | null }[]) {
  const values = lines.map((l) => deliveryValue(l.weightKg, l.rateKesPerKg)).filter((v): v is string => v !== null)
  return {
    kg: lines.length ? addDecimal(...lines.map((l) => l.weightKg)) : "0.00",
    valueKes: values.length ? addDecimal(...values) : null,
  }
}

/** §7.1 / §12.3: deliveries only for active members whose consent is recorded. Returns an error, or null. */
export function memberDeliveryBlock(m: { status: string; consentGiven: boolean; fullName: string } | null): string | null {
  if (!m) return "Choose a member from the list."
  if (m.status !== "active") return `${m.fullName} is not an active member. Ask the cooperative administrator.`
  if (!m.consentGiven) return `${m.fullName} has no consent recorded, so deliveries can't be entered yet. Ask the cooperative administrator.`
  return null
}

/** §7.3: same member + same material + same date + same weight. */
export function duplicateDeliveryWarning(matches: { materialName: string; weightKg: string }[]): RecordWarning | null {
  if (matches.length === 0) return null
  const list = matches.map((m) => `${m.materialName} ${formatKg(m.weightKg)}`).join(", ")
  return { kind: "duplicate", message: `This member already has a delivery on this date with the same material and weight (${list}). Is it the same delivery?` }
}

export interface DeliveryListParams extends BaseListParams {
  memberId: string | null
  materialId: string | null
}

export function parseDeliveryParams(params: RawParams): DeliveryListParams {
  return { ...parseBaseParams(params), memberId: readId(params, "member"), materialId: readId(params, "material") }
}

export function deliveryParamsToQuery(p: DeliveryListParams) {
  return { from: p.from, to: p.to, site: p.siteId, member: p.memberId, material: p.materialId, deleted: p.deleted }
}
