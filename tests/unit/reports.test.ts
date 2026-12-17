/**
 * P9 reports R1–R4: every figure equals the P7 indicator service for the same
 * filters (no separate maths), PDF and Excel render (also for an empty period),
 * and a quarter builds well within 15 s on the fixture plus the demo data.
 */
import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import ExcelJS from "exceljs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { Database } from "../../db/drizzle"
import * as schema from "../../db/schema"
import { buildDemoPlan } from "../../db/demo/plan"
import { loadDemo } from "../../db/demo/load"
import { computeIndicators, type IndicatorScope } from "@/lib/indicators/queries"
import { buildReport } from "@/lib/reports/build"
import {
  canRunReport,
  cellParts,
  formatCell,
  monthPeriod,
  parsePeriodKey,
  periodChoices,
  previousPeriod,
  quarterPeriod,
  REPORT_CODES,
  reportFileName,
  reportsForRole,
  resolveReportPeriod,
  type ReportDocument,
  type ReportSection,
} from "@/lib/reports/definitions"
import { reportToXlsx } from "@/lib/reports/excel"
import { reportToPdf } from "@/lib/reports/pdf"
import { EXPECTED as E } from "../fixtures/known-month"
import { loadKnownMonth } from "../fixtures/load-known-month"

const ADMIN: IndicatorScope = { role: "sys_admin", siteId: null }
const OCT = monthPeriod(2026, 10)
const Q4 = quarterPeriod(2026, 4)
const all = (p: { from: string; to: string }) => ({ from: p.from, to: p.to, subCountyId: null, siteId: null, materialId: null })

let client: PGlite
let db: Database
let adminId: string
const opts = () => ({ scope: ADMIN, siteId: null, generatedBy: "Test Admin (admin)", now: new Date("2027-01-05T08:00:00Z") })

const table = (doc: ReportDocument, title: string) => doc.sections.find((s): s is Extract<ReportSection, { kind: "table" }> => s.kind === "table" && s.title.startsWith(title))!
const value = (cell: Parameters<typeof cellParts>[0]) => cellParts(cell, "text").value
const row = (t: Extract<ReportSection, { kind: "table" }>, label: string) => t.rows.find((r) => r[0] === label)!

beforeAll(async () => {
  client = new PGlite()
  const pg = drizzle(client, { schema })
  await migrate(pg, { migrationsFolder: "./drizzle" })
  db = pg as unknown as Database
  const [u] = await db.insert(schema.appUser).values({ username: "admin", fullName: "Admin", passwordHash: "x", role: "sys_admin" }).returning({ id: schema.appUser.id })
  adminId = u.id
  await loadKnownMonth(db, adminId)
})

afterAll(async () => {
  await client?.close()
})

describe("report periods and access", () => {
  it("parses months and quarters, and rejects anything else", () => {
    expect(parsePeriodKey("2026-10")).toMatchObject({ kind: "month", from: "2026-10-01", to: "2026-10-31", label: "October 2026" })
    expect(parsePeriodKey("2026-Q4")).toMatchObject({ kind: "quarter", from: "2026-10-01", to: "2026-12-31" })
    expect(parsePeriodKey("2026-13")).toBeNull()
    expect(parsePeriodKey("2026-Q5")).toBeNull()
    expect(parsePeriodKey("Robert'); drop table")).toBeNull()
  })

  it("steps back across a year end", () => {
    expect(previousPeriod(monthPeriod(2027, 1)).key).toBe("2026-12")
    expect(previousPeriod(quarterPeriod(2027, 1)).key).toBe("2026-Q4")
  })

  it("offers this month and 23 before it, and 8 quarters; defaults to the last complete one", () => {
    const now = new Date("2027-01-15T09:00:00Z")
    const months = periodChoices("month", now)
    expect(months).toHaveLength(24)
    expect(months[0].key).toBe("2027-01")
    expect(months[23].key).toBe("2025-02")
    expect(periodChoices("quarter", now).map((p) => p.key).slice(0, 3)).toEqual(["2027-Q1", "2026-Q4", "2026-Q3"])
    expect(resolveReportPeriod("R1", null, now).key).toBe("2026-12")
    expect(resolveReportPeriod("R2", null, now).key).toBe("2026-Q4")
  })

  it("only accepts the period kinds a report allows", () => {
    const now = new Date("2027-01-15T09:00:00Z")
    expect(resolveReportPeriod("R1", "2026-Q4", now).key).toBe("2026-12")
    expect(resolveReportPeriod("R2", "2026-10", now).key).toBe("2026-Q4")
    expect(resolveReportPeriod("R3", "2026-Q3", now).key).toBe("2026-Q3")
    expect(resolveReportPeriod("R3", "2026-10", now).key).toBe("2026-10")
  })

  it("follows the §3.1 reports row: County reports for the County, R4 for the cooperative", () => {
    expect(reportsForRole("sys_admin")).toEqual([...REPORT_CODES])
    expect(reportsForRole("county_officer")).toEqual(["R1", "R2", "R3"])
    expect(reportsForRole("mrf_supervisor")).toEqual(["R1", "R2", "R3"])
    expect(reportsForRole("coop_admin")).toEqual(["R4"])
    expect(reportsForRole("viewer")).toEqual([...REPORT_CODES])
    expect(reportsForRole("data_clerk")).toEqual([])
    expect(canRunReport("county_officer", "R4")).toBe(false)
  })

  it("names files by report, title and period", () => {
    expect(reportFileName("R1", OCT, "pdf")).toBe("R1-monthly-waste-summary-2026-10.pdf")
    expect(reportFileName("R3", Q4, "xlsx")).toBe("R3-material-flow-and-epr-volumes-2026-Q4.xlsx")
  })

  it("formats cells for the PDF", () => {
    expect(formatCell("1400.00", "t")).toBe("1.40 t")
    expect(formatCell("6800.00", "kes")).toBe("KES 6,800")
    expect(formatCell(0.5214, "pct")).toBe("52.1%")
    expect(formatCell(null, "pct")).toBe("–")
    expect(formatCell({ value: 3, kind: "int" }, "text")).toBe("3")
  })
})

describe("R1 monthly waste summary (known month)", () => {
  let doc: ReportDocument
  beforeAll(async () => {
    doc = await buildReport("R1", OCT, opts(), db)
  })

  it("shows every indicator equal to the P7 service, for this and the previous month", async () => {
    const [cur, prev] = await Promise.all([computeIndicators(ADMIN, all(OCT), db), computeIndicators(ADMIN, all(previousPeriod(OCT)), db)])
    const t = table(doc, "Indicators")
    expect(value(row(t, "Received at MRF")[1])).toBe(cur.received.kg)
    expect(value(row(t, "Received at MRF")[1])).toBe(E.receivedKg)
    expect(value(row(t, "Recovered (diverted from dumpsites)")[1])).toBe(E.recoveredKg)
    expect(value(row(t, "Sales revenue")[1])).toBe(E.revenueKes)
    expect(value(row(t, "Disposed at dumpsites")[1])).toBe(E.disposedKg)
    expect(value(row(t, "Truck trips")[1])).toBe(E.truckTrips)
    expect(value(row(t, "Recovery rate")[1])).toBe(cur.recoveryRate)
    expect(value(row(t, "Diversion from dumpsite")[1])).toBe(cur.diversionRate)
    expect(value(row(t, "Estimated share")[1])).toBe(cur.estimatedShare)
    expect(value(row(t, "Payments to members")[1])).toBe(cur.payments.kes)
    expect(value(row(t, "Received at MRF")[2])).toBe(prev.received.kg)
  })

  it("has site, sub-county and material tables whose totals match the indicators", () => {
    const sites = table(doc, "By site")
    expect(value(sites.total![1])).toBe(E.receivedKg)
    expect(value(sites.total![6])).toBe(E.disposedKg)
    const subs = table(doc, "By sub-county")
    expect(value(row(subs, "Mwatate")[4])).toBe(E.mwatate.disposedKg)
    expect(value(row(subs, "Mwatate")[5])).toBe(E.mwatate.truckKg)
    const mats = table(doc, "By material")
    expect(value(mats.total![1])).toBe(E.recoveredKg)
    expect(value(mats.total![3])).toBe(E.soldKg)
  })

  it("states its period, author and estimated share (RPT-03)", () => {
    expect(doc.period.label).toBe("October 2026")
    expect(doc.generatedBy).toBe("Test Admin (admin)")
    expect(doc.estimatedShare).toBeCloseTo(2820 / 4330, 6)
    expect(doc.scope).toBe("All sites")
  })
})

describe("R2, R3, R4", () => {
  it("R2: quarter total and the NDC indicator equal the indicators; months add up", async () => {
    const doc = await buildReport("R2", Q4, { ...opts(), notes: "Weighbridge down 3–10 Nov" }, db)
    const q = await computeIndicators(ADMIN, all(Q4), db)
    const ndc = doc.sections.find((s) => s.kind === "figures" && s.title === "NDC indicator")
    expect(ndc && ndc.kind === "figures" && ndc.items[0].value).toBe(q.recovered.kg)
    const t = table(doc, "Monthly breakdown")
    const received = row(t, "Received at MRF")
    expect(value(received[4])).toBe(q.received.kg)
    expect(value(received[1])).toBe(E.receivedKg) // October
    expect(doc.sections.at(-1)).toMatchObject({ kind: "text", title: "Notes", body: "Weighbridge down 3–10 Nov" })
  })

  it("R3: sold by buyer type adds up to sold by material", async () => {
    const doc = await buildReport("R3", OCT, opts(), db)
    expect(value(table(doc, "Sold by material and buyer type").total![2])).toBe(E.soldKg)
    expect(value(table(doc, "Recovered and sold by material").total![4])).toBe(E.soldKg)
    const pet = table(doc, "Recovered and sold by material").rows.find((r) => String(r[0]).includes("PET"))!
    expect(pet[3]).toMatch(/^Mixed \(40% estimated\)$/)
    expect(doc.estimatedOf).toBe("recovered kg")
  })

  it("R4: member groups add up to active members; no names anywhere", async () => {
    const doc = await buildReport("R4", OCT, opts(), db)
    const ind = await computeIndicators(ADMIN, all(OCT), db)
    for (const title of ["Active members by sex", "Active members by age band", "Active members by disability"]) {
      const t = table(doc, title)
      expect(t.rows.reduce((s, r) => s + Number(value(r[1])), 0)).toBe(ind.activeMembers)
    }
    expect(value(table(doc, "Deliveries by material").total![1])).toBe(E.deliveredKg)
    expect(JSON.stringify(doc)).not.toMatch(/FIXTURE Member|FIX000/)
  })
})

describe("rendering", () => {
  it("renders every report as PDF and Excel, also for an empty period", async () => {
    for (const code of REPORT_CODES) {
      for (const period of [code === "R2" ? Q4 : OCT, code === "R2" ? quarterPeriod(2020, 1) : monthPeriod(2020, 1)]) {
        const doc = await buildReport(code, period, opts(), db)
        const pdf = await reportToPdf(doc)
        expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
        const xlsx = await reportToXlsx(doc)
        const wb = new ExcelJS.Workbook()
        await wb.xlsx.load(xlsx as unknown as ArrayBuffer)
        expect(wb.worksheets[0].name).toBe("Summary")
        expect(wb.worksheets.length).toBe(1 + doc.sections.filter((s) => s.kind === "table").length)
      }
    }
  }, 120_000)

  it("keeps numbers as numbers in Excel", async () => {
    const doc = await buildReport("R1", OCT, opts(), db)
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load((await reportToXlsx(doc)) as unknown as ArrayBuffer)
    const ws = wb.getWorksheet("By site")!
    const total = ws.getRow(ws.rowCount - 2)
    expect(total.getCell(1).value).toBe("Total")
    expect(total.getCell(2).value).toBe(1400)
  })

  it("builds and renders a quarter well under 15 s with the demo data loaded", async () => {
    await loadDemo(db, buildDemoPlan("2026-12-31"), { passwordHash: "x", adminId })
    const started = Date.now()
    const doc = await buildReport("R2", Q4, opts(), db)
    await reportToPdf(doc)
    await reportToXlsx(doc)
    expect(Date.now() - started).toBeLessThan(15_000)
  }, 60_000)
})
