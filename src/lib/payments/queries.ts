import "server-only"

import { and, count, desc, eq, gte, lte, sum, type SQL } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import db from "@/db/drizzle"
import { appUser, member, memberPayment } from "@/db/schema"
import type { CurrentUser } from "@/lib/auth/session"
import { PAGE_SIZE } from "@/lib/records/list-params"
import { notDeleted } from "@/lib/records/query"
import type { PaymentListParams } from "./definitions"

/** Member payment reads (coop admin + sys admin only; callers check). Every query goes through paymentWhere(). */
export function paymentWhere(user: CurrentUser, p: PaymentListParams): SQL | undefined {
  const includeDeleted = p.deleted && user.role === "sys_admin"
  return and(
    includeDeleted ? undefined : notDeleted(memberPayment),
    p.from ? gte(memberPayment.paymentDate, p.from) : undefined,
    p.to ? lte(memberPayment.paymentDate, p.to) : undefined,
    p.memberId ? eq(memberPayment.memberId, p.memberId) : undefined,
    p.method ? eq(memberPayment.method, p.method) : undefined
  )
}

const creator = alias(appUser, "creator")
const columns = {
  id: memberPayment.id,
  paymentDate: memberPayment.paymentDate,
  memberId: memberPayment.memberId,
  memberNo: member.memberNo,
  memberName: member.fullName,
  amountKes: memberPayment.amountKes,
  method: memberPayment.method,
  reference: memberPayment.reference,
  periodStart: memberPayment.periodStart,
  periodEnd: memberPayment.periodEnd,
  notes: memberPayment.notes,
  isDeleted: memberPayment.isDeleted,
  deletedReason: memberPayment.deletedReason,
  deletedAt: memberPayment.deletedAt,
  createdAt: memberPayment.createdAt,
  createdByName: creator.fullName,
}

/** Joins for payment rows. No where: every caller adds paymentWhere() (not deleted). */
function baseSelect() {
  return db
    .select(columns)
    .from(memberPayment)
    .innerJoin(member, eq(member.id, memberPayment.memberId))
    .innerJoin(creator, eq(creator.id, memberPayment.createdById))
}

export type PaymentListRow = Awaited<ReturnType<typeof loadPaymentsForExport>>[number]
const order = [desc(memberPayment.paymentDate), desc(memberPayment.createdAt)]

export async function loadPaymentPage(user: CurrentUser, p: PaymentListParams) {
  const where = paymentWhere(user, p)
  const [rows, [matched], [totals]] = await Promise.all([
    baseSelect().where(where).orderBy(...order).limit(PAGE_SIZE).offset((p.page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(memberPayment).where(where),
    db.select({ payments: count(), kes: sum(memberPayment.amountKes) }).from(memberPayment).where(and(where, notDeleted(memberPayment))),
  ])
  return { rows, matched: matched?.n ?? 0, totals: { payments: totals?.payments ?? 0, kes: totals?.kes ?? "0" } }
}

export const EXPORT_MAX_ROWS = 50_000
export async function loadPaymentsForExport(user: CurrentUser, p: PaymentListParams) {
  return baseSelect()
    .where(paymentWhere(user, { ...p, deleted: false }))
    .orderBy(...order)
    .limit(EXPORT_MAX_ROWS)
}

export async function loadPayment(user: CurrentUser, id: string) {
  const [row] = await baseSelect()
    .where(and(eq(memberPayment.id, id), user.role === "sys_admin" ? undefined : notDeleted(memberPayment)))
    .limit(1)
  return row ?? null
}
