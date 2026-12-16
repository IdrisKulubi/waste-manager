/**
 * Payments to members (MEM-04): a record only, no payment integration. Only the
 * cooperative administrator and system administrator see or manage them. Pure module.
 */
import { z } from "zod"
import type { AppRole } from "@/lib/auth/roles"
import { compareDecimal, isDecimal, toDecimal } from "@/lib/decimal"
import { parseBaseParams, readEnum, readId, type BaseListParams, type RawParams } from "@/lib/records/list-params"
import { optionalText, recordDate, requiredId } from "@/lib/records/rules"
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/sales/definitions"
import { isDateString } from "@/lib/time"

export const PAYMENT_ROLES = ["coop_admin", "sys_admin"] as const satisfies readonly AppRole[]
export const PAYMENT_MAX_KES = "1000000"

export const MEMBER_PAYMENT_FIELDS = ["paymentDate", "memberId", "amountKes", "method", "reference", "periodStart", "periodEnd", "notes", "reason"] as const

const optionalDate = (label: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || isDateString(v), `Enter a real ${label} date.`)
    .transform((v) => (v === "" ? null : v))

export const memberPaymentSchema = (now: () => Date = () => new Date()) =>
  z
    .object({
      paymentDate: recordDate("Date", now),
      memberId: requiredId("Choose the member."),
      amountKes: z
        .string()
        .trim()
        .transform((v) => v.replace(/,/g, "").replace(/^KES\s*/i, ""))
        .superRefine((v, ctx) => {
          if (v === "") return void ctx.addIssue({ code: "custom", message: "Enter the amount paid." })
          if (!isDecimal(v)) return void ctx.addIssue({ code: "custom", message: "Enter a number, with at most 2 decimals." })
          if (compareDecimal(v, 0) <= 0) return void ctx.addIssue({ code: "custom", message: "The amount must be more than 0." })
          if (compareDecimal(v, PAYMENT_MAX_KES) > 0) ctx.addIssue({ code: "custom", message: "That amount is far too high. Check the number." })
        })
        .transform((v) => (isDecimal(v) ? toDecimal(v) : v)),
      method: z.enum(PAYMENT_METHODS, { errorMap: () => ({ message: "Choose cash, M-Pesa or bank." }) }),
      reference: optionalText(60, "Reference"),
      periodStart: optionalDate("start"),
      periodEnd: optionalDate("end"),
      notes: optionalText(1000, "Notes"),
    })
    .superRefine((v, ctx) => {
      if (v.periodStart && v.periodEnd && v.periodStart > v.periodEnd) {
        ctx.addIssue({ code: "custom", path: ["periodEnd"], message: "The period can't end before it starts." })
      }
    })

export type MemberPaymentInput = z.output<ReturnType<typeof memberPaymentSchema>>

/** Coop admin manages payments freely; the system administrator gives a reason (§7.2). */
export function paymentEditDecision(role: AppRole, isDeleted: boolean): { allowed: true; needsReason: boolean } | { allowed: false; reason: string } {
  if (isDeleted) return { allowed: false, reason: "This payment is deleted. Restore it first." }
  if (role === "coop_admin") return { allowed: true, needsReason: false }
  if (role === "sys_admin") return { allowed: true, needsReason: true }
  return { allowed: false, reason: "Only the cooperative administrator can change payments." }
}

export interface PaymentListParams extends Omit<BaseListParams, "siteId"> {
  memberId: string | null
  method: PaymentMethod | null
}

export function parsePaymentParams(params: RawParams): PaymentListParams {
  const base = parseBaseParams(params)
  return { from: base.from, to: base.to, page: base.page, deleted: base.deleted, memberId: readId(params, "member"), method: readEnum(params, "method", PAYMENT_METHODS) }
}

export function paymentParamsToQuery(p: PaymentListParams) {
  return { from: p.from, to: p.to, member: p.memberId, method: p.method, deleted: p.deleted }
}
