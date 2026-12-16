/**
 * Sales (SAL-01, SAL-02; §7.1 price; §7.3 duplicates). Pure module.
 * Line totals and the sale total are computed here, decimal-safe, on the server;
 * whatever the browser shows is only a preview.
 */
import { z } from "zod"
import { addDecimal, compareDecimal, isDecimal, multiplyDecimal, toDecimal } from "@/lib/decimal"
import { formatKes } from "@/lib/format"
import { repeatedMaterials } from "@/lib/records/lines"
import { parseBaseParams, readEnum, readId, type BaseListParams, type RawParams } from "@/lib/records/list-params"
import { optionalText, RECORD_LIMITS, recordDate, requiredId, weightKg, type RecordWarning } from "@/lib/records/rules"

export const PAYMENT_STATUSES = ["paid", "pending"] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = { paid: "Paid", pending: "Pending" }

export const PAYMENT_METHODS = ["cash", "mpesa", "bank"] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = { cash: "Cash", mpesa: "M-Pesa", bank: "Bank" }

export const SALE_FIELDS = ["saleDate", "siteId", "buyerId", "referenceNo", "paymentStatus", "paymentMethod", "notes", "reason"] as const
export const SALE_LINE_FIELDS = { materialId: "lineMaterial", weightKg: "lineKg", priceKesPerKg: "linePrice" } as const

const price = z
  .string()
  .trim()
  .transform((v) => v.replace(/,/g, "").replace(/^KES\s*/i, ""))
  .superRefine((v, ctx) => {
    if (v === "") return void ctx.addIssue({ code: "custom", message: "Enter the price per kg." })
    if (!isDecimal(v)) return void ctx.addIssue({ code: "custom", message: "Enter a number, with at most 2 decimals." })
    if (compareDecimal(v, 0) <= 0) return void ctx.addIssue({ code: "custom", message: "The price must be more than 0." })
    if (compareDecimal(v, RECORD_LIMITS.salePriceMaxKes) > 0) ctx.addIssue({ code: "custom", message: "That price is far too high. Check the number." })
  })
  .transform((v) => (isDecimal(v) ? toDecimal(v) : v))

export const saleLineSchema = z.object({
  materialId: requiredId("Choose the material."),
  weightKg: weightKg(RECORD_LIMITS.sortingLineMaxKg),
  priceKesPerKg: price,
})

export const saleSchema = (now: () => Date = () => new Date()) =>
  z
    .object({
      saleDate: recordDate("Date", now),
      siteId: requiredId("Choose the site that sold."),
      buyerId: requiredId("Choose the buyer."),
      referenceNo: optionalText(60, "Reference number"),
      paymentStatus: z.enum(PAYMENT_STATUSES, { errorMap: () => ({ message: "Choose paid or pending." }) }),
      paymentMethod: z
        .string()
        .trim()
        .transform((v) => (v === "" ? null : v))
        .refine((v) => v === null || (PAYMENT_METHODS as readonly string[]).includes(v), "Choose cash, M-Pesa or bank."),
      notes: optionalText(1000, "Notes"),
      lines: z.array(saleLineSchema).min(1, "Add at least one material.").max(40, "At most 40 lines."),
    })
    .superRefine((v, ctx) => {
      if (v.paymentStatus === "paid" && !v.paymentMethod) {
        ctx.addIssue({ code: "custom", path: ["paymentMethod"], message: "How was it paid? Choose cash, M-Pesa or bank." })
      }
      for (const i of repeatedMaterials(v.lines)) {
        ctx.addIssue({ code: "custom", path: ["lines", i, "materialId"], message: "This material is already on another line. Add the weights together." })
      }
    })
    .transform((v) => ({ ...v, paymentMethod: v.paymentMethod as PaymentMethod | null }))

export type SaleInput = z.output<ReturnType<typeof saleSchema>>

/** Line total = kg × price (rounded to cents, half-up); sale total = Σ line totals. Never from the browser. */
export function computeSaleTotals<L extends { weightKg: string; priceKesPerKg: string }>(lines: L[]) {
  const withTotals = lines.map((l) => ({ ...l, lineTotalKes: multiplyDecimal(l.weightKg, l.priceKesPerKg) }))
  const totalKes = withTotals.length ? addDecimal(...withTotals.map((l) => l.lineTotalKes)) : "0.00"
  return { lines: withTotals, totalKes }
}

/** §7.1: a price above the configured threshold is a warning. */
export function highPriceWarning(lines: { priceKesPerKg: string }[], materialName: (i: number) => string): RecordWarning | null {
  const high = lines.map((l, i) => ({ l, i })).filter(({ l }) => compareDecimal(l.priceKesPerKg, RECORD_LIMITS.salePriceWarnKes) > 0)
  if (high.length === 0) return null
  const list = high.map(({ l, i }) => `${materialName(i)} at ${formatKes(l.priceKesPerKg)}/kg`).join(", ")
  return { kind: "high_price", message: `Unusually high price: ${list}. Prices above ${formatKes(RECORD_LIMITS.salePriceWarnKes)}/kg are rare. Check it.` }
}

/** §7.3: same buyer + same reference number (ignoring case and spaces). */
export function normaliseReference(ref: string | null): string | null {
  const v = ref?.replace(/\s+/g, "").toUpperCase()
  return v ? v : null
}

export function duplicateSaleWarning(matches: { saleDate: string }[]): RecordWarning | null {
  if (matches.length === 0) return null
  const dates = matches.map((m) => m.saleDate.split("-").reverse().join("/")).join(", ")
  return { kind: "duplicate", message: `This buyer already has a sale with this reference number (${dates}). Is it the same sale?` }
}

export interface SaleListParams extends BaseListParams {
  buyerId: string | null
  materialId: string | null
  paymentStatus: PaymentStatus | null
}

export function parseSaleParams(params: RawParams): SaleListParams {
  return {
    ...parseBaseParams(params),
    buyerId: readId(params, "buyer"),
    materialId: readId(params, "material"),
    paymentStatus: readEnum(params, "status", PAYMENT_STATUSES),
  }
}

export function saleParamsToQuery(p: SaleListParams) {
  return { from: p.from, to: p.to, site: p.siteId, buyer: p.buyerId, material: p.materialId, status: p.paymentStatus, deleted: p.deleted }
}
