import "server-only"
import defaultDb, { type Database } from "@/db/drizzle"
import { estimatedShare, type WeightSum } from "@/lib/indicators/definitions"
import {
  activeMembersByGroup,
  computeIndicators,
  deliveredByMaterial,
  loadDashboardOptions,
  monthlySiteSummary,
  recoveredByMaterial,
  soldByMaterial,
  soldByMaterialAndBuyerType,
  topBuyers,
  type IndicatorScope,
  type Indicators,
} from "@/lib/indicators/queries"
import { AGE_BANDS, DISABILITY_LABELS, SEX_LABELS } from "@/lib/members/definitions"
import { BUYER_TYPE_LABELS } from "@/lib/reference/definitions"
import { sumDecimal } from "@/lib/decimal"
import { monthsOf, previousPeriod, REPORTS, type Cell, type CellKind, type ReportCode, type ReportDocument, type ReportPeriod, type ReportSection } from "./definitions"

/**
 * buildReport(code, period, …) → a ReportDocument (requirements §10.1). Every figure
 * comes from the P7 indicator service (src/lib/indicators/queries.ts); nothing is
 * calculated a second way here. The PDF and Excel renderers both draw this document.
 */

export interface ReportOptions {
  scope: IndicatorScope
  /** Fixed site for site-bound users; null = all sites. */
  siteId: string | null
  siteName?: string | null
  generatedBy: string
  /** R2 notes field. */
  notes?: string | null
  now?: Date
}

const filters = (p: ReportPeriod, siteId: string | null, extra: { subCountyId?: string | null } = {}) => ({
  from: p.from,
  to: p.to,
  subCountyId: extra.subCountyId ?? null,
  siteId,
  materialId: null,
})

/** A cell with its own kind, for tables whose rows mix tonnes, KES and rates. */
const c = (value: string | number | null, kind: CellKind): Cell => ({ value, kind })

const share = (w: WeightSum) => estimatedShare(w)

/** Relative change, or null when there is nothing to compare with. */
function change(cur: string | number | null, prev: string | number | null): number | null {
  if (cur === null || prev === null) return null
  const a = Number(cur)
  const b = Number(prev)
  return b === 0 ? null : (a - b) / b
}

/** The main indicator rows (R1, R2): label, kind and value from an Indicators result. */
const INDICATOR_ROWS: { label: string; kind: CellKind; value: (i: Indicators) => string | number | null }[] = [
  { label: "Received at MRF", kind: "t", value: (i) => i.received.kg },
  { label: "Recovered (diverted from dumpsites)", kind: "t", value: (i) => i.recovered.kg },
  { label: "Residual rejected at MRF", kind: "t", value: (i) => i.residual.kg },
  { label: "Sold", kind: "t", value: (i) => i.sold.kg },
  { label: "Sales revenue", kind: "kes", value: (i) => i.sold.revenueKes },
  { label: "Average sale price (KES/kg)", kind: "price", value: (i) => i.averagePrice },
  { label: "Disposed at dumpsites", kind: "t", value: (i) => i.disposed.kg },
  { label: "Truck deliveries", kind: "t", value: (i) => i.truck.kg },
  { label: "Truck trips", kind: "int", value: (i) => i.truck.trips },
  { label: "Recovery rate", kind: "pct", value: (i) => i.recoveryRate },
  { label: "Diversion from dumpsite", kind: "pct", value: (i) => i.diversionRate },
  { label: "Estimated share", kind: "pct", value: (i) => i.estimatedShare },
  { label: "Active cooperative members", kind: "int", value: (i) => i.activeMembers },
  { label: "Delivered by members (kg)", kind: "kg", value: (i) => i.delivered.kg },
  { label: "Payments to members", kind: "kes", value: (i) => i.payments.kes },
]

const ESTIMATED_OF = "received, recovered and disposed kg"

/* ------------------------------------------------------------------ R1 */

async function buildR1(p: ReportPeriod, o: ReportOptions, db: Database): Promise<Omit<ReportDocument, "code" | "title" | "audience" | "period" | "scope" | "generatedAt" | "generatedBy">> {
  const prev = previousPeriod(p)
  const f = filters(p, o.siteId)
  const [cur, before, bySite, recovered, sold, options] = await Promise.all([
    computeIndicators(o.scope, f, db),
    computeIndicators(o.scope, filters(prev, o.siteId), db),
    monthlySiteSummary(o.scope, f, db),
    recoveredByMaterial(o.scope, f, db),
    soldByMaterial(o.scope, f, db),
    loadDashboardOptions(db),
  ])
  const bySubCounty = await Promise.all(
    options.subCounties.map(async (sc) => ({ name: sc.label, ind: await computeIndicators(o.scope, filters(p, o.siteId, { subCountyId: sc.value }), db) }))
  )

  const summary: ReportSection = {
    kind: "table",
    title: `Indicators: ${p.label} compared with ${prev.label}`,
    sheet: "Indicators",
    columns: [
      { header: "Indicator", kind: "text", width: 3 },
      { header: p.label, kind: "text", width: 1.4 },
      { header: prev.label, kind: "text", width: 1.4 },
      { header: "Change", kind: "pct", width: 1 },
    ],
    rows: INDICATOR_ROWS.map((r) => {
      const a = r.value(cur)
      const b = r.value(before)
      return [r.label, c(a, r.kind), c(b, r.kind), r.kind === "pct" ? null : change(a, b)]
    }),
    note: "Change is relative to the previous month; for rates it is left blank. Recovered = recyclable and organic material sorted out at the MRF.",
  }

  const siteRows = bySite.filter((r) => r.month === p.key)
  const siteTable: ReportSection = {
    kind: "table",
    title: "By site",
    sheet: "By site",
    columns: [
      { header: "Site", kind: "text", width: 2 },
      { header: "Received (kg)", kind: "kg" },
      { header: "Recovered (kg)", kind: "kg" },
      { header: "Residual (kg)", kind: "kg" },
      { header: "Sold (kg)", kind: "kg" },
      { header: "Revenue (KES)", kind: "kes" },
      { header: "Disposed here (kg)", kind: "kg" },
      { header: "Estimated", kind: "pct" },
    ],
    rows: siteRows.map((r) => [r.siteName, r.receivedKg, r.recoveredKg, r.residualKg, r.soldKg, r.revenueKes, r.disposedKg, share({ kg: r.weightKg, estimatedKg: r.estimatedKg })]),
    total: [
      "Total",
      sumDecimal(siteRows.map((r) => r.receivedKg)),
      sumDecimal(siteRows.map((r) => r.recoveredKg)),
      sumDecimal(siteRows.map((r) => r.residualKg)),
      sumDecimal(siteRows.map((r) => r.soldKg)),
      sumDecimal(siteRows.map((r) => r.revenueKes)),
      sumDecimal(siteRows.map((r) => r.disposedKg)),
      share({ kg: sumDecimal(siteRows.map((r) => r.weightKg)), estimatedKg: sumDecimal(siteRows.map((r) => r.estimatedKg)) }),
    ],
    note: "Disposal is shown at the dumpsite it went to. Estimated: share of all kg on the row (received, recovered, residual, sold and disposed) that was estimated.",
  }

  const subCountyTable: ReportSection = {
    kind: "table",
    title: "By sub-county",
    sheet: "By sub-county",
    columns: [
      { header: "Sub-county", kind: "text", width: 2 },
      { header: "Received (kg)", kind: "kg" },
      { header: "Recovered (kg)", kind: "kg" },
      { header: "Sold (kg)", kind: "kg" },
      { header: "Disposed (kg)", kind: "kg" },
      { header: "Truck deliveries (kg)", kind: "kg" },
      { header: "Trips", kind: "int" },
    ],
    rows: bySubCounty.map(({ name, ind }) => [name, ind.received.kg, ind.recovered.kg, ind.sold.kg, ind.disposed.kg, ind.truck.kg, ind.truck.trips]),
    note: "Records count in the sub-county of their site; truck trips in the sub-county they came from. Sites without a sub-county are not in this table.",
  }

  return {
    estimatedShare: cur.estimatedShare,
    estimatedOf: ESTIMATED_OF,
    sections: [figures(cur), summary, siteTable, subCountyTable, materialTable(recovered, sold)],
  }
}

/** Headline figures for the top of R1 and R2. */
function figures(i: Indicators): ReportSection {
  return {
    kind: "figures",
    title: "Headline figures",
    items: [
      { label: "Received at MRF", value: i.received.kg, valueKind: "t", note: estNote(share(i.received)) },
      { label: "Recovered", value: i.recovered.kg, valueKind: "t", note: estNote(share(i.recovered)) },
      { label: "Sold", value: i.sold.kg, valueKind: "t", note: null },
      { label: "Disposed", value: i.disposed.kg, valueKind: "t", note: estNote(share(i.disposed)) },
      { label: "Recovery rate", value: i.recoveryRate, valueKind: "pct" },
      { label: "Diversion from dumpsite", value: i.diversionRate, valueKind: "pct" },
      { label: "Sales revenue", value: i.sold.revenueKes, valueKind: "kes" },
      { label: "Estimated share", value: i.estimatedShare, valueKind: "pct" },
    ],
  }
}

const estNote = (s: number | null) => (s === null || s === 0 ? null : `${(s * 100).toFixed(1)}% estimated`)

type TableSection = Extract<ReportSection, { kind: "table" }>

function materialTable(recovered: Awaited<ReturnType<typeof recoveredByMaterial>>, sold: Awaited<ReturnType<typeof soldByMaterial>>): TableSection {
  const codes = new Map<string, string>()
  for (const r of recovered) codes.set(r.code, r.name)
  for (const s of sold) codes.set(s.code, s.name)
  const rows = [...codes].map(([code, name]) => {
    const r = recovered.find((x) => x.code === code)
    const s = sold.find((x) => x.code === code)
    return [name, r?.kg ?? "0.00", r ? share(r) : null, s?.kg ?? "0.00", s?.revenueKes ?? "0.00", s?.averagePrice ?? null] as Cell[]
  })
  return {
    kind: "table",
    title: "By material",
    sheet: "By material",
    columns: [
      { header: "Material", kind: "text", width: 2.6 },
      { header: "Recovered (kg)", kind: "kg" },
      { header: "Estimated", kind: "pct" },
      { header: "Sold (kg)", kind: "kg" },
      { header: "Revenue (KES)", kind: "kes" },
      { header: "Avg price (KES/kg)", kind: "price" },
    ],
    rows,
    total: [
      "Total",
      sumDecimal(recovered.map((r) => r.kg)),
      share({ kg: sumDecimal(recovered.map((r) => r.kg)), estimatedKg: sumDecimal(recovered.map((r) => r.estimatedKg)) }),
      sumDecimal(sold.map((s) => s.kg)),
      sumDecimal(sold.map((s) => s.revenueKes)),
      null,
    ],
  }
}

/* ------------------------------------------------------------------ R2 */

async function buildR2(p: ReportPeriod, o: ReportOptions, db: Database) {
  const months = monthsOf(p)
  const [total, ...perMonth] = await Promise.all([
    computeIndicators(o.scope, filters(p, o.siteId), db),
    ...months.map((m) => computeIndicators(o.scope, filters(m, o.siteId), db)),
  ])
  const [recovered, sold] = await Promise.all([recoveredByMaterial(o.scope, filters(p, o.siteId), db), soldByMaterial(o.scope, filters(p, o.siteId), db)])

  const ndc: ReportSection = {
    kind: "figures",
    title: "NDC indicator",
    items: [
      { label: "Tonnes diverted from the dumpsites", value: total.recovered.kg, valueKind: "t", note: estNote(share(total.recovered)) },
      { label: "Disposed at dumpsites", value: total.disposed.kg, valueKind: "t", note: estNote(share(total.disposed)) },
      { label: "Diversion from dumpsite", value: total.diversionRate, valueKind: "pct" },
    ],
  }

  const monthly: ReportSection = {
    kind: "table",
    title: "Monthly breakdown",
    sheet: "Monthly",
    columns: [
      { header: "Indicator", kind: "text", width: 3 },
      ...months.map((m) => ({ header: m.label, kind: "text" as const, width: 1.3 })),
      { header: p.label.split(" (")[0], kind: "text" as const, width: 1.3 },
    ],
    rows: INDICATOR_ROWS.map((r) => [r.label, ...perMonth.map((i) => c(r.value(i), r.kind)), c(r.value(total), r.kind)]),
    note: "Tonnes diverted from the dumpsites (NDC) = recovered: recyclable and organic material sorted out at the MRF instead of going to a dumpsite.",
  }

  const sections: ReportSection[] = [figures(total), ndc, monthly, materialTable(recovered, sold)]
  sections.push({ kind: "text", title: "Notes", body: o.notes?.trim() || "No notes." })
  return { estimatedShare: total.estimatedShare, estimatedOf: ESTIMATED_OF, sections }
}

/* ------------------------------------------------------------------ R3 */

function methodFlag(s: number | null): string {
  if (s === null) return "–"
  if (s === 0) return "Weighed"
  if (s === 1) return "Estimated"
  return `Mixed (${(s * 100).toFixed(0)}% estimated)`
}

async function buildR3(p: ReportPeriod, o: ReportOptions, db: Database) {
  const f = filters(p, o.siteId)
  const [ind, recovered, sold, byType] = await Promise.all([
    computeIndicators(o.scope, f, db),
    recoveredByMaterial(o.scope, f, db),
    soldByMaterial(o.scope, f, db),
    soldByMaterialAndBuyerType(o.scope, f, db),
  ])

  const base = materialTable(recovered, sold)
  const flow: TableSection = {
    ...base,
    title: "Recovered and sold by material",
    columns: [...base.columns.slice(0, 3), { header: "Recovered: weighed or estimated", kind: "text", width: 1.8 }, ...base.columns.slice(3)],
    rows: base.rows.map((row) => [...row.slice(0, 3), methodFlag(row[2] as number | null), ...row.slice(3)]),
    total: base.total && [...base.total.slice(0, 3), "", ...base.total.slice(3)],
  }

  const buyerTypes: ReportSection = {
    kind: "table",
    title: "Sold by material and buyer type (EPR volumes)",
    sheet: "By buyer type",
    columns: [
      { header: "Material", kind: "text", width: 2.6 },
      { header: "Buyer type", kind: "text", width: 1.4 },
      { header: "Sold (kg)", kind: "kg" },
      { header: "Revenue (KES)", kind: "kes" },
      { header: "Avg price (KES/kg)", kind: "price" },
    ],
    rows: byType.map((r) => [r.name, BUYER_TYPE_LABELS[r.buyerType], r.kg, r.revenueKes, r.averagePrice]),
    total: ["Total", "", sumDecimal(byType.map((r) => r.kg)), sumDecimal(byType.map((r) => r.revenueKes)), ind.averagePrice],
    note: "Sales weights are recorded as weighed at the point of sale.",
  }

  const head: ReportSection = {
    kind: "figures",
    title: "Totals",
    items: [
      { label: "Recovered", value: ind.recovered.kg, valueKind: "t", note: estNote(share(ind.recovered)) },
      { label: "Sold", value: ind.sold.kg, valueKind: "t" },
      { label: "Sales revenue", value: ind.sold.revenueKes, valueKind: "kes" },
      { label: "Average price", value: ind.averagePrice, valueKind: "price" },
    ],
  }
  return { estimatedShare: share(ind.recovered), estimatedOf: "recovered kg", sections: [head, flow, buyerTypes] }
}

/* ------------------------------------------------------------------ R4 */

async function buildR4(p: ReportPeriod, o: ReportOptions, db: Database) {
  const f = { ...filters(p, o.siteId), subCountyId: null }
  const [ind, groups, delivered, sold, buyers] = await Promise.all([
    computeIndicators(o.scope, f, db),
    activeMembersByGroup(o.scope, f, db),
    deliveredByMaterial(o.scope, f, db),
    soldByMaterial(o.scope, f, db),
    topBuyers(o.scope, f, 10, db),
  ])

  const head: ReportSection = {
    kind: "figures",
    title: "Headline figures",
    items: [
      { label: "Active members", value: ind.activeMembers, valueKind: "int", note: "with a delivery in the month" },
      { label: "Delivered by members (kg)", value: ind.delivered.kg, valueKind: "kg", note: estNote(share(ind.delivered)) },
      { label: "kg per active member", value: ind.kgPerMember, valueKind: "price", note: "kg" },
      { label: "Sales revenue", value: ind.sold.revenueKes, valueKind: "kes", note: `${ind.sold.sales} sales` },
      { label: "Average price", value: ind.averagePrice, valueKind: "price", note: "KES per kg" },
      { label: "Payments to members", value: ind.payments.kes, valueKind: "kes", note: `${ind.payments.payments} payments` },
    ],
  }

  const by = <K extends string>(key: (g: (typeof groups)[number]) => K, order: readonly K[], label: (k: K) => string) =>
    order
      .map((k) => [label(k), groups.filter((g) => key(g) === k).reduce((s, g) => s + g.members, 0)] as [string, number])
      .filter(([, n]) => n > 0)

  const sexRows = by((g) => g.sex, ["female", "male", "prefer_not_to_say"] as const, (k) => SEX_LABELS[k])
  const ageRows = by((g) => g.ageBand, AGE_BANDS, (k) => k)
  const disRows = by((g) => g.disability, ["none", "some", "a_lot", "cannot"] as const, (k) => DISABILITY_LABELS[k])
  const total = ind.activeMembers
  const groupTable = (title: string, sheet: string, rows: [string, number][]): ReportSection => ({
    kind: "table",
    title,
    sheet,
    columns: [
      { header: "Group", kind: "text", width: 2 },
      { header: "Active members", kind: "int" },
      { header: "Share", kind: "pct" },
    ],
    rows: rows.map(([k, n]) => [k, n, total ? n / total : null]),
    total: ["Total", total, total ? 1 : null],
  })

  const deliveries: ReportSection = {
    kind: "table",
    title: "Deliveries by material",
    sheet: "Deliveries",
    columns: [
      { header: "Material", kind: "text", width: 2.6 },
      { header: "Delivered (kg)", kind: "kg" },
      { header: "Estimated", kind: "pct" },
    ],
    rows: delivered.map((d) => [d.name, d.kg, share(d)]),
    total: ["Total", ind.delivered.kg, share(ind.delivered)],
  }

  const sales: ReportSection = {
    kind: "table",
    title: "Sales by material",
    sheet: "Sales",
    columns: [
      { header: "Material", kind: "text", width: 2.6 },
      { header: "Sold (kg)", kind: "kg" },
      { header: "Revenue (KES)", kind: "kes" },
      { header: "Avg price (KES/kg)", kind: "price" },
    ],
    rows: sold.map((s) => [s.name, s.kg, s.revenueKes, s.averagePrice]),
    total: ["Total", ind.sold.kg, ind.sold.revenueKes, ind.averagePrice],
  }

  const buyerTable: ReportSection = {
    kind: "table",
    title: "Top buyers",
    sheet: "Buyers",
    columns: [
      { header: "Buyer", kind: "text", width: 2.6 },
      { header: "Sales", kind: "int" },
      { header: "Sold (kg)", kind: "kg" },
      { header: "Revenue (KES)", kind: "kes" },
    ],
    rows: buyers.map((b) => [b.name, b.sales, b.kg, b.revenueKes]),
  }

  return {
    estimatedShare: share(ind.delivered),
    estimatedOf: "kg delivered by members",
    sections: [
      head,
      groupTable("Active members by sex", "Members by sex", sexRows),
      groupTable("Active members by age band", "Members by age", ageRows),
      groupTable("Active members by disability", "Members by disability", disRows),
      deliveries,
      sales,
      buyerTable,
      { kind: "text", title: "Personal data", body: "This report holds totals only. Member names and ID numbers are never included." } as ReportSection,
    ],
  }
}

/* ------------------------------------------------------------------ entry */

export async function buildReport(code: ReportCode, period: ReportPeriod, o: ReportOptions, db: Database = defaultDb): Promise<ReportDocument> {
  const body = code === "R1" ? await buildR1(period, o, db) : code === "R2" ? await buildR2(period, o, db) : code === "R3" ? await buildR3(period, o, db) : await buildR4(period, o, db)
  return {
    code,
    title: REPORTS[code].title,
    audience: REPORTS[code].audience,
    period,
    scope: o.siteId ? `${o.siteName ?? "One site"} only` : "All sites",
    generatedAt: o.now ?? new Date(),
    generatedBy: o.generatedBy,
    ...body,
  }
}
