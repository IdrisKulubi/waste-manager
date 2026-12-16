/**
 * P7 indicator tests (requirements §8): the real SQL from src/lib/indicators/queries.ts
 * runs on an in-memory Postgres (PGlite) with every migration applied, loaded with the
 * known-month fixture. Each indicator is checked against the hand-calculated value.
 */
import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { Database } from "../../db/drizzle"
import * as schema from "../../db/schema"
import {
  activeMembersByGroup,
  computeIndicators,
  countyTrend,
  deliveredByMaterial,
  memberActivity,
  monthlySiteSummary,
  recoveredByMaterial,
  revenueTrend,
  soldByMaterial,
  topBuyers,
  truckBreakdowns,
  type IndicatorScope,
} from "@/lib/indicators/queries"
import {
  averagePrice,
  diversionRate,
  estimatedNote,
  estimatedShare,
  fillMonths,
  kgPerMember,
  monthKeys,
  parseDashboardParams,
  recoveryRate,
  resolvePeriod,
} from "@/lib/indicators/definitions"
import { canSeeMemberData } from "@/lib/members/definitions"
import { EXPECTED as E, FIXTURE_MONTH } from "../fixtures/known-month"
import { loadKnownMonth } from "../fixtures/load-known-month"

const ADMIN: IndicatorScope = { role: "sys_admin", siteId: null }
const OCT = { ...FIXTURE_MONTH, subCountyId: null, siteId: null, materialId: null }

let client: PGlite
let db: Database
let ids: Awaited<ReturnType<typeof loadKnownMonth>>
let ind: Awaited<ReturnType<typeof computeIndicators>>

beforeAll(async () => {
  client = new PGlite()
  const pg = drizzle(client, { schema })
  await migrate(pg, { migrationsFolder: "./drizzle" })
  db = pg as unknown as Database
  const [user] = await db
    .insert(schema.appUser)
    .values({ username: "fixture", fullName: "Fixture loader", passwordHash: "x", role: "sys_admin" })
    .returning({ id: schema.appUser.id })
  ids = await loadKnownMonth(db, user.id)
  ind = await computeIndicators(ADMIN, OCT, db)
}, 120_000)

afterAll(async () => {
  await client?.close()
})

describe("each indicator matches the fixture (October 2026)", () => {
  it("received at MRF", () => expect(ind.received).toEqual({ kg: E.receivedKg, estimatedKg: E.receivedEstimatedKg }))
  it("recovered (recyclable or organic; residual material excluded)", () =>
    expect(ind.recovered).toEqual({ kg: E.recoveredKg, estimatedKg: E.recoveredEstimatedKg }))
  it("residual rejected at MRF", () => expect(ind.residual).toEqual({ kg: E.residualKg, estimatedKg: E.residualEstimatedKg }))
  it("sold", () => expect(ind.sold.kg).toBe(E.soldKg))
  it("disposed", () => expect(ind.disposed).toEqual({ kg: E.disposedKg, estimatedKg: E.disposedEstimatedKg }))
  it("truck deliveries", () => {
    expect(ind.truck.kg).toBe(E.truckKg)
    expect(ind.truck.estimatedKg).toBe(E.truckEstimatedKg)
    expect(ind.truck.trips).toBe(E.truckTrips)
  })
  it("recovery rate", () => expect(ind.recoveryRate).toBeCloseTo(E.recoveryRate, 10))
  it("diversion from dumpsite", () => expect(ind.diversionRate).toBeCloseTo(E.diversionRate, 10))
  it("sales revenue", () => expect(ind.sold.revenueKes).toBe(E.revenueKes))
  it("average price, overall and by material", async () => {
    expect(ind.averagePrice).toBeCloseTo(E.averagePrice, 10)
    const rows = await soldByMaterial(ADMIN, OCT, db)
    expect(Object.fromEntries(rows.map((r) => [r.code, r.averagePrice]))).toEqual(E.averagePriceByMaterial)
  })
  it("estimated share", () => expect(ind.estimatedShare).toBeCloseTo(E.estimatedShare, 10))
  it("active members", () => expect(ind.activeMembers).toBe(E.activeMembers))
  it("kg delivered and kg per active member", () => {
    expect(ind.delivered.kg).toBe(E.deliveredKg)
    expect(ind.delivered.estimatedKg).toBe(E.deliveredEstimatedKg)
    expect(ind.kgPerMember).toBe(E.kgPerMember)
  })
  it("payments to members", () => {
    expect(ind.payments.kes).toBe(E.paymentsKes)
    expect(ind.payments.payments).toBe(E.payments)
  })
  it("members by sex, age band and disability", async () => {
    const rows = await activeMembersByGroup(ADMIN, OCT, db)
    const by = (k: "sex" | "ageBand" | "disability") =>
      rows.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r[k]]: (acc[r[k]] ?? 0) + r.members }), {})
    expect(by("sex")).toEqual(E.membersBySex)
    expect(by("ageBand")).toEqual(E.membersByAgeBand)
    expect(by("disability")).toEqual(E.membersByDisability)
  })
})

describe("breakdowns for the charts and tables", () => {
  it("recovered by material", async () => {
    const rows = await recoveredByMaterial(ADMIN, OCT, db)
    expect(Object.fromEntries(rows.map((r) => [r.code, r.kg]))).toEqual(E.recoveredByMaterial)
  })
  it("truck tonnes by origin sub-county", async () => {
    const { byOrigin } = await truckBreakdowns(ADMIN, OCT, db)
    expect(Object.fromEntries(byOrigin.map((r) => [r.label, r.kg]))).toEqual(E.truckByOrigin)
  })
  it("top buyers by revenue", async () => {
    const rows = await topBuyers(ADMIN, OCT, 10, db)
    expect(rows.map((r) => ({ name: r.name, revenueKes: r.revenueKes }))).toEqual(E.topBuyers)
  })
  it("kg delivered by material", async () => {
    const rows = await deliveredByMaterial(ADMIN, OCT, db)
    expect(Object.fromEntries(rows.map((r) => [r.code, r.kg]))).toEqual({ PAP: "20.00", PET: "15.00", ALU: "4.00" })
  })
  it("monthly summary by site adds up to the indicators", async () => {
    const rows = await monthlySiteSummary(ADMIN, OCT, db)
    const sum = (k: "receivedKg" | "recoveredKg" | "residualKg" | "soldKg" | "revenueKes" | "disposedKg") =>
      rows.reduce((a, r) => a + Number(r[k]), 0).toFixed(2)
    expect(sum("receivedKg")).toBe(E.receivedKg)
    expect(sum("recoveredKg")).toBe(E.recoveredKg)
    expect(sum("residualKg")).toBe(E.residualKg)
    expect(sum("soldKg")).toBe(E.soldKg)
    expect(sum("revenueKes")).toBe(E.revenueKes)
    expect(sum("disposedKg")).toBe(E.disposedKg)
    // Disposal is counted at the dumpsite it went to.
    expect(rows.find((r) => r.siteName === "Riata dumpsite")?.disposedKg).toBe("2160.00")
  })
  it("12-month trends fill every month and match the fixture", async () => {
    const trend = await countyTrend(ADMIN, OCT, db)
    expect(trend.rows).toHaveLength(12)
    expect(trend.rows[0].month).toBe("2025-11")
    for (const [m, v] of Object.entries(E.trend)) {
      const r = trend.rows.find((x) => x.month === m)!
      expect({ received: r.received, recovered: r.recovered, disposed: r.disposed }).toEqual(v)
    }
    const revenue = await revenueTrend(ADMIN, OCT, db)
    for (const [m, v] of Object.entries(E.revenueTrend)) expect(revenue.rows.find((x) => x.month === m)?.revenue).toBe(v)
  })
  it("member activity lists members with deliveries or payments in the period", async () => {
    const rows = await memberActivity(ADMIN, OCT, db)
    expect(rows.map((r) => [r.fullName, r.kg, r.paidKes])).toEqual([
      ["FIXTURE Member One", "30.00", "500.00"],
      ["FIXTURE Member Two", "5.00", "75.00"],
      ["FIXTURE Member Three", "4.00", "0.00"],
    ])
  })
})

describe("filters", () => {
  it("site Riata: only disposal (either end) and trucks remain", async () => {
    const r = await computeIndicators(ADMIN, { ...OCT, siteId: ids.siteId["Riata dumpsite"] }, db)
    expect({ receivedKg: r.received.kg, recoveredKg: r.recovered.kg, soldKg: r.sold.kg, disposedKg: r.disposed.kg, truckKg: r.truck.kg }).toEqual(E.riata)
  })
  it("material PET: recovered, sold and deliveries change; mixed rates are not shown", async () => {
    const r = await computeIndicators(ADMIN, { ...OCT, materialId: ids.materialId.PET }, db)
    expect({
      recoveredKg: r.recovered.kg,
      recoveredEstimatedKg: r.recovered.estimatedKg,
      soldKg: r.sold.kg,
      revenueKes: r.sold.revenueKes,
      deliveredKg: r.delivered.kg,
      activeMembers: r.activeMembers,
      receivedKg: r.received.kg,
    }).toEqual(E.pet)
    expect(r.materialFiltered).toBe(true)
    expect(r.recoveryRate).toBeNull()
    expect(r.diversionRate).toBeNull()
    expect(r.estimatedShare).toBeCloseTo(80 / 200, 10)
  })
  it("sub-county Mwatate", async () => {
    const r = await computeIndicators(ADMIN, { ...OCT, subCountyId: ids.subCountyId.Mwatate }, db)
    expect({ receivedKg: r.received.kg, disposedKg: r.disposed.kg, truckKg: r.truck.kg }).toEqual(E.mwatate)
  })
  it("a site-bound user only sees their own site, whatever the filter says", async () => {
    const supervisor: IndicatorScope = { role: "mrf_supervisor", siteId: ids.siteId["Chakaleri dumpsite"] }
    const r = await computeIndicators(supervisor, OCT, db)
    expect(r.received.kg).toBe("0.00")
    expect(r.disposed.kg).toBe("40.00")
    expect(r.payments.kes).toBe("0.00")
    const none = await computeIndicators({ role: "data_clerk", siteId: null }, OCT, db)
    expect(none.received.kg).toBe("0.00")
  })
})

describe("empty period and division by zero", () => {
  it("a month with no records gives zeros and no ratios, without crashing", async () => {
    const r = await computeIndicators(ADMIN, { ...OCT, from: "2025-01-01", to: "2025-01-31" }, db)
    expect(r.received.kg).toBe("0.00")
    expect(r.sold.revenueKes).toBe("0.00")
    expect(r.activeMembers).toBe(0)
    expect(r.recoveryRate).toBeNull()
    expect(r.diversionRate).toBeNull()
    expect(r.estimatedShare).toBeNull()
    expect(r.averagePrice).toBeNull()
    expect(r.kgPerMember).toBeNull()
    expect(await memberActivity(ADMIN, { ...OCT, from: "2025-01-01", to: "2025-01-31" }, db)).toEqual([])
  })
  it("ratio helpers return null on a zero whole", () => {
    expect(recoveryRate("5", "0")).toBeNull()
    expect(diversionRate("0", "0")).toBeNull()
    expect(estimatedShare({ kg: "0", estimatedKg: "0" })).toBeNull()
    expect(averagePrice("100", "0")).toBeNull()
    expect(kgPerMember("10", 0)).toBeNull()
    expect(estimatedNote(null)).toBeNull()
    expect(estimatedNote(0)).toBe("all weighed")
    expect(estimatedNote(0.651)).toBe("65.1% estimated")
  })
})

describe("soft-deleted records are excluded from every indicator", () => {
  it("deleting more records lowers each total by exactly their weight", async () => {
    await db.transaction(async (tx) => {
      const del = { isDeleted: true, deletedReason: "test", deletedAt: new Date() }
      await tx.update(schema.intakeLoad).set(del)
      await tx.update(schema.sortingBatch).set(del)
      await tx.update(schema.sale).set(del)
      await tx.update(schema.disposal).set(del)
      await tx.update(schema.truckTrip).set(del)
      await tx.update(schema.memberDelivery).set(del)
      await tx.update(schema.memberPayment).set(del)
      const r = await computeIndicators(ADMIN, OCT, tx as unknown as Database)
      for (const v of [r.received.kg, r.recovered.kg, r.residual.kg, r.sold.kg, r.sold.revenueKes, r.disposed.kg, r.truck.kg, r.delivered.kg, r.payments.kes])
        expect(v).toBe("0.00")
      expect(r.activeMembers).toBe(0)
      expect(await activeMembersByGroup(ADMIN, OCT, tx as unknown as Database)).toEqual([])
      expect(await topBuyers(ADMIN, OCT, 10, tx as unknown as Database)).toEqual([])
      expect(await monthlySiteSummary(ADMIN, OCT, tx as unknown as Database)).toEqual([])
      tx.rollback()
    }).catch((e: Error) => {
      if (!/rollback/i.test(e.message)) throw e
    })
    // Rolled back: the fixture is intact for the other tests.
    expect((await computeIndicators(ADMIN, OCT, db)).received.kg).toBe(E.receivedKg)
  })
})

describe("role access", () => {
  it("the County officer and viewer do not get the member table; coop and system admins do", () => {
    expect(canSeeMemberData("county_officer")).toBe(false)
    expect(canSeeMemberData("viewer")).toBe(false)
    expect(canSeeMemberData("coop_admin")).toBe(true)
    expect(canSeeMemberData("sys_admin")).toBe(true)
  })
  it("indicators and aggregate breakdowns carry no member names", async () => {
    const text = JSON.stringify([ind, await activeMembersByGroup(ADMIN, OCT, db), await deliveredByMaterial(ADMIN, OCT, db)])
    expect(text).not.toMatch(/FIXTURE Member|FIX000/)
  })
})

describe("period and month helpers", () => {
  const now = new Date("2026-12-17T09:00:00Z")
  it("presets", () => {
    expect(resolvePeriod("this_month", { from: null, to: null }, now)).toEqual({ from: "2026-12-01", to: "2026-12-31" })
    expect(resolvePeriod("last_month", { from: null, to: null }, now)).toEqual({ from: "2026-11-01", to: "2026-11-30" })
    expect(resolvePeriod("this_quarter", { from: null, to: null }, now)).toEqual({ from: "2026-10-01", to: "2026-12-31" })
    expect(resolvePeriod("last_12_months", { from: null, to: null }, now)).toEqual({ from: "2026-01-01", to: "2026-12-31" })
    expect(resolvePeriod("custom", { from: "2026-10-31", to: "2026-10-01" }, now)).toEqual({ from: "2026-10-01", to: "2026-10-31" })
  })
  it("January's last month is December of the year before", () => {
    expect(resolvePeriod("last_month", { from: null, to: null }, new Date("2027-01-05T09:00:00Z"))).toEqual({ from: "2026-12-01", to: "2026-12-31" })
  })
  it("params: dates alone mean custom; bad ids are dropped", () => {
    const f = parseDashboardParams({ from: "2026-10-01", to: "2026-10-31", site: "nope" }, now)
    expect(f).toMatchObject({ preset: "custom", from: "2026-10-01", to: "2026-10-31", siteId: null })
    expect(parseDashboardParams({}, now)).toMatchObject({ preset: "this_month", from: "2026-12-01" })
  })
  it("month keys and filling", () => {
    expect(monthKeys("2026-02-10", 3)).toEqual(["2025-12", "2026-01", "2026-02"])
    expect(fillMonths(["2026-01", "2026-02"], [{ month: "2026-02", series: "a", value: "5" }], ["a", "b"] as const)).toEqual([
      { month: "2026-01", a: "0.00", b: "0.00" },
      { month: "2026-02", a: "5.00", b: "0.00" },
    ])
  })
})
