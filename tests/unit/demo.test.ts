/**
 * P8 demo data: the plan follows the business rules, and loading it into a migrated
 * database (PGlite) gives dashboard figures equal to the plan's own totals.
 */
import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import { eq } from "drizzle-orm"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import type { Database } from "../../db/drizzle"
import * as schema from "../../db/schema"
import { buildDemoPlan, DEMO_ACCOUNTS, DEMO_DAYS, DEMO_TAG, weekday, type DemoPlan } from "../../db/demo/plan"
import { loadDemo, type DemoLoadResult } from "../../db/demo/load"
import { computeIndicators } from "@/lib/indicators/queries"
import { compareDecimal, multiplyDecimal, sumDecimal } from "@/lib/decimal"
import { addDays } from "@/lib/time"

const END = "2027-01-10"
const plan = buildDemoPlan(END)

const sum = (xs: string[]) => sumDecimal(xs)

describe("demo plan", () => {
  it("is the same every time for the same end date", () => {
    expect(buildDemoPlan(END)).toEqual(plan)
  })

  it("covers DEMO_DAYS days ending on the end date, with nothing on Sundays", () => {
    expect(plan.to).toBe(END)
    expect(plan.from).toBe(addDays(END, -(DEMO_DAYS - 1)))
    const dates = [...plan.trips, ...plan.intakes, ...plan.sorting, ...plan.sales, ...plan.disposals, ...plan.deliveries, ...plan.payments].map((x) => x.date)
    for (const d of dates) {
      expect(d >= plan.from && d <= plan.to).toBe(true)
      expect(weekday(d)).not.toBe(0)
    }
  })

  it("is realistic in size: trips most working days, members delivering every week", () => {
    expect(plan.trips.length).toBeGreaterThan(150)
    expect(plan.sorting.length).toBeGreaterThan(40)
    expect(plan.sales.length).toBeGreaterThan(20)
    expect(plan.deliveries.length).toBeGreaterThan(400)
    expect(plan.payments.length).toBeGreaterThan(100)
  })

  it("labels every person and vehicle DEMO", () => {
    for (const m of plan.members) {
      expect(m.fullName.startsWith("DEMO ")).toBe(true)
      expect(m.nationalId.startsWith("DEMO")).toBe(true)
    }
    for (const t of plan.trips) expect(t.vehicle.startsWith("DEMO")).toBe(true)
  })

  it("has one route A intake per MRF trip, with the same weight, and no intake for dumpsite trips", () => {
    const mrfTrips = plan.trips.filter((t) => t.to === "MRF")
    const routeA = plan.intakes.filter((i) => i.route === "A")
    expect(routeA.map((i) => i.trip).sort()).toEqual(mrfTrips.map((t) => t.key).sort())
    for (const i of routeA) expect(i.kg).toBe(plan.trips.find((t) => t.key === i.trip)!.kg)
    for (const i of plan.intakes.filter((x) => x.route === "B")) expect(i.from).not.toBeNull()
  })

  it("gives each dumpsite trip a direct-truck disposal of the same weight", () => {
    for (const t of plan.trips.filter((x) => x.to !== "MRF")) {
      const d = plan.disposals.filter((x) => x.trip === t.key)
      expect(d).toHaveLength(1)
      expect(d[0]).toMatchObject({ source: "direct_truck", to: t.to, site: t.to, kg: t.kg })
    }
  })

  it("never sorts more in a day than came into the MRF that day", () => {
    for (const b of plan.sorting) {
      const inToday = sum(plan.intakes.filter((i) => i.date === b.date).map((i) => i.kg))
      const out = sum([b.residualKg, ...b.lines.map((l) => l.kg)])
      expect(compareDecimal(out, inToday)).toBeLessThanOrEqual(0)
    }
  })

  it("never sells more of a material than has been recovered by the sale date", () => {
    for (const x of plan.sales) {
      for (const l of x.lines) {
        const recovered = sum(plan.sorting.filter((b) => b.date <= x.date).flatMap((b) => b.lines.filter((ln) => ln.material === l.material).map((ln) => ln.kg)))
        const sold = sum(plan.sales.filter((y) => y.date <= x.date).flatMap((y) => y.lines.filter((ln) => ln.material === l.material).map((ln) => ln.kg)))
        expect(compareDecimal(sold, recovered)).toBeLessThanOrEqual(0)
      }
    }
  })

  it("sends all MRF residual (up to the last Saturday) to Riata", () => {
    const lastSat = [...plan.sorting].map((b) => b.date).filter((d) => weekday(d) === 6).at(-1)!
    const residual = sum(plan.sorting.filter((b) => b.date <= lastSat).map((b) => b.residualKg))
    const disposed = sum(plan.disposals.filter((d) => d.source === "mrf_residual").map((d) => d.kg))
    expect(disposed).toBe(residual)
    for (const d of plan.disposals.filter((x) => x.source === "mrf_residual")) expect(d).toMatchObject({ to: "Riata dumpsite", site: "MRF" })
  })

  it("only active members deliver, and each payment equals that member's deliveries in its period", () => {
    const active = new Set(plan.members.filter((m) => m.status === "active").map((m) => m.key))
    for (const d of plan.deliveries) expect(active.has(d.member)).toBe(true)
    for (const p of plan.payments) {
      const owed = sum(
        plan.deliveries.filter((d) => d.member === p.member && d.date >= p.periodStart && d.date <= p.periodEnd).map((d) => multiplyDecimal(d.kg, d.rate))
      )
      expect(p.kes).toBe(owed)
      expect(p.periodEnd).toBe(p.date)
    }
  })

  it("has one demo account for every role except the system administrator", () => {
    expect(DEMO_ACCOUNTS.map((a) => a.role).sort()).toEqual(["coop_admin", "county_officer", "data_clerk", "mrf_supervisor", "viewer"])
    for (const a of DEMO_ACCOUNTS) expect(a.site !== null).toBe(a.role === "mrf_supervisor" || a.role === "data_clerk")
  })
})

describe("loading the demo data", () => {
  let client: PGlite
  let db: Database
  let adminId: string
  let result: DemoLoadResult

  const totals = (p: DemoPlan) => ({
    received: sum(p.intakes.map((i) => i.kg)),
    recovered: sum(p.sorting.flatMap((b) => b.lines.map((l) => l.kg))),
    residual: sum(p.sorting.map((b) => b.residualKg)),
    soldKg: sum(p.sales.flatMap((x) => x.lines.map((l) => l.kg))),
    revenue: sum(p.sales.flatMap((x) => x.lines.map((l) => multiplyDecimal(l.kg, l.price)))),
    disposed: sum(p.disposals.map((d) => d.kg)),
    truck: sum(p.trips.map((t) => t.kg)),
    delivered: sum(p.deliveries.map((d) => d.kg)),
    paid: sum(p.payments.map((x) => x.kes)),
  })

  beforeAll(async () => {
    client = new PGlite()
    const pg = drizzle(client, { schema })
    await migrate(pg, { migrationsFolder: "./drizzle" })
    db = pg as unknown as Database
    const [admin] = await db
      .insert(schema.appUser)
      .values({ username: "admin", fullName: "Admin", passwordHash: "x", role: "sys_admin" })
      .returning({ id: schema.appUser.id })
    adminId = admin.id
    result = await loadDemo(db, plan, { passwordHash: "$2a$12$demo-hash-for-tests", adminId })
  })

  afterAll(async () => {
    await client?.close()
  })

  it("creates every demo account with the right role, site and no forced password change", async () => {
    expect(result.accountsCreated.sort()).toEqual(DEMO_ACCOUNTS.map((a) => a.username).sort())
    const users = await db.select().from(schema.appUser)
    const [mrf] = await db.select().from(schema.site).where(eq(schema.site.name, "MRF"))
    for (const a of DEMO_ACCOUNTS) {
      const u = users.find((x) => x.username === a.username)!
      expect(u.role).toBe(a.role)
      expect(u.siteId).toBe(a.site ? mrf.id : null)
      expect(u.mustChangePassword).toBe(false)
    }
  })

  it("tags every record DEMO", async () => {
    const trips = await db.select({ notes: schema.truckTrip.notes }).from(schema.truckTrip)
    expect(trips.length).toBe(plan.trips.length)
    expect(trips.every((t) => t.notes === DEMO_TAG)).toBe(true)
  })

  it("gives County dashboard figures equal to the plan's totals", async () => {
    const t = totals(plan)
    const ind = await computeIndicators({ role: "sys_admin", siteId: null }, { from: plan.from, to: plan.to, subCountyId: null, siteId: null, materialId: null }, db)
    expect(ind.received.kg).toBe(t.received)
    expect(ind.recovered.kg).toBe(t.recovered)
    expect(ind.residual.kg).toBe(t.residual)
    expect(ind.sold.kg).toBe(t.soldKg)
    expect(ind.sold.revenueKes).toBe(t.revenue)
    expect(ind.disposed.kg).toBe(t.disposed)
    expect(ind.truck.kg).toBe(t.truck)
    expect(ind.truck.trips).toBe(plan.trips.length)
    expect(ind.delivered.kg).toBe(t.delivered)
    expect(ind.payments.kes).toBe(t.paid)
    expect(ind.activeMembers).toBe(plan.members.filter((m) => m.status === "active").length)
    // Rates land in a believable range for the demo.
    expect(ind.recoveryRate).toBeGreaterThan(0.45)
    expect(ind.recoveryRate).toBeLessThan(0.8)
    expect(ind.estimatedShare).toBeGreaterThan(0.1)
    expect(ind.estimatedShare).toBeLessThan(0.7)
  })

  it("refuses to load the demo data twice", async () => {
    await expect(loadDemo(db, plan, { passwordHash: "x", adminId })).rejects.toThrow(/already loaded/)
  })
})
