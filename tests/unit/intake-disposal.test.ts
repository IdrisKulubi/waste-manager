import { describe, expect, it } from "vitest"
import { disposalDuplicateWarning, disposalSchema, findDuplicateDisposals, parseDisposalParams } from "@/lib/disposal/definitions"
import { findDuplicateIntakes, intakeDuplicateWarning, intakeSchema, parseIntakeParams } from "@/lib/intake/definitions"

const MRF = "6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const RIATA = "7a1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const TRIP = "8b1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const NOW = new Date("2026-12-16T07:00:00Z")

const routeA = {
  intakeDate: "2026-12-16",
  intakeTime: "10:15",
  siteId: MRF,
  route: "A",
  sourceType: "truck_trip",
  truckTripId: TRIP,
  originSiteId: "",
  weightKg: "3200",
  weightMethod: "weighed",
  notes: "",
}

describe("MRF intake validation (INT-01, §7.1)", () => {
  const schema = intakeSchema(() => NOW)

  it("accepts a route A load linked to a trip", () => {
    const r = schema.parse(routeA)
    expect(r).toMatchObject({ route: "A", truckTripId: TRIP, originSiteId: null, weightKg: "3200.00" })
  })

  it("route B without an origin dumpsite is an error on that field", () => {
    const r = schema.safeParse({ ...routeA, route: "B", sourceType: "other", truckTripId: "" })
    expect(r.success).toBe(false)
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(["originSiteId"])
  })

  it("route B from Riata is fine without a trip", () => {
    const r = schema.parse({ ...routeA, route: "B", sourceType: "member_delivery", truckTripId: "", originSiteId: RIATA })
    expect(r).toMatchObject({ originSiteId: RIATA, truckTripId: null })
  })

  it("a 'truck trip' source needs the trip", () => {
    const r = schema.safeParse({ ...routeA, truckTripId: "" })
    expect(r.error?.issues.map((i) => i.path[0])).toEqual(["truckTripId"])
  })

  it("drops a trip for other sources and an origin for route A", () => {
    const r = schema.parse({ ...routeA, sourceType: "other", originSiteId: RIATA })
    expect(r.truckTripId).toBeNull()
    expect(r.originSiteId).toBeNull()
  })

  it("keeps the shared rules: future date, weight > 0, method required", () => {
    expect(schema.safeParse({ ...routeA, intakeDate: "2026-12-17" }).success).toBe(false)
    expect(schema.safeParse({ ...routeA, weightKg: "0" }).success).toBe(false)
    expect(schema.safeParse({ ...routeA, weightMethod: "" }).success).toBe(false)
  })
})

describe("intake duplicates (§7.3)", () => {
  const existing = [
    { id: "a", siteId: MRF, intakeDate: "2026-12-16", intakeTime: "10:00:00", weightKg: "3200.00", route: "A" },
    { id: "b", siteId: MRF, intakeDate: "2026-12-16", intakeTime: "10:00:00", weightKg: "3200.00", route: "B" },
    { id: "c", siteId: MRF, intakeDate: "2026-12-16", intakeTime: "10:00:00", weightKg: "3100.00", route: "A" },
  ]
  const input = { siteId: MRF, intakeDate: "2026-12-16", intakeTime: "10:30", weightKg: "3200.00", route: "A" }

  it("same site + date + weight + route within 30 minutes", () => {
    expect(findDuplicateIntakes(input, existing).map((x) => x.id)).toEqual(["a"])
    expect(findDuplicateIntakes({ ...input, intakeTime: "10:31" }, existing)).toEqual([])
    expect(findDuplicateIntakes({ ...input, id: "a" }, existing)).toEqual([])
  })

  it("compares weights as numbers (3200 = 3200.00)", () => {
    expect(findDuplicateIntakes({ ...input, weightKg: "3200" }, existing)).toHaveLength(1)
  })

  it("warning text names the time", () => {
    expect(intakeDuplicateWarning([{ intakeTime: "10:00:00" }])?.message).toMatch(/10:00/)
  })
})

describe("disposal (DSP-01, §7.3)", () => {
  const schema = disposalSchema(() => NOW)
  const valid = {
    disposalDate: "2026-12-16",
    siteId: MRF,
    disposalSiteId: RIATA,
    source: "mrf_residual",
    truckTripId: "",
    weightKg: "850.5",
    weightMethod: "estimated",
    notes: "",
  }

  it("accepts a valid disposal", () => {
    expect(schema.parse(valid)).toMatchObject({ weightKg: "850.50", truckTripId: null })
  })

  it("requires the dumpsite and source", () => {
    expect(schema.safeParse({ ...valid, disposalSiteId: "" }).success).toBe(false)
    expect(schema.safeParse({ ...valid, source: "" }).success).toBe(false)
  })

  it("duplicate: same dumpsite + date + weight + source", () => {
    const existing = [
      { id: "a", disposalSiteId: RIATA, disposalDate: "2026-12-16", weightKg: "850.50", source: "mrf_residual" },
      { id: "b", disposalSiteId: RIATA, disposalDate: "2026-12-16", weightKg: "850.50", source: "other" },
    ]
    const input = { disposalSiteId: RIATA, disposalDate: "2026-12-16", weightKg: "850.5", source: "mrf_residual" }
    expect(findDuplicateDisposals(input, existing).map((x) => x.id)).toEqual(["a"])
    expect(disposalDuplicateWarning(1)?.kind).toBe("duplicate")
    expect(disposalDuplicateWarning(0)).toBeNull()
  })
})

describe("list params", () => {
  it("intake filters", () => {
    expect(parseIntakeParams({ route: "B", source: "other", origin: RIATA })).toMatchObject({ route: "B", sourceType: "other", originSiteId: RIATA })
    expect(parseIntakeParams({ route: "C" }).route).toBeNull()
  })
  it("disposal filters", () => {
    expect(parseDisposalParams({ dumpsite: RIATA, source: "direct_truck" })).toMatchObject({ disposalSiteId: RIATA, source: "direct_truck" })
  })
})
