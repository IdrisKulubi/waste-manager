import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { toCsv, exportFileName, type ExportColumn } from "@/lib/records/csv"
import { parseBaseParams, toQueryString } from "@/lib/records/list-params"
import {
  canDeleteRecord,
  canEditRecord,
  canRestoreRecord,
  minutesApart,
  oldDateWarning,
  siteForNewRecord,
  weightKg,
  type Actor,
  type RecordOwner,
} from "@/lib/records/rules"
import {
  capacityWarning,
  duplicateWarning,
  findDuplicateTrips,
  parseTripParams,
  truckTripSchema,
} from "@/lib/trips/definitions"

const SITE_A = "6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const SITE_B = "7a1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const VEH = "8b1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const SUB = "9c1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const CLERK = "1d1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const OTHER = "2e1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"

// 16 Dec 2026, 10:00 in Nairobi (07:00 UTC).
const NOW = new Date("2026-12-16T07:00:00Z")

const clerk: Actor = { id: CLERK, role: "data_clerk", siteId: SITE_A }
const supervisor: Actor = { id: OTHER, role: "mrf_supervisor", siteId: SITE_A }
const admin: Actor = { id: OTHER, role: "sys_admin", siteId: null }
const officer: Actor = { id: OTHER, role: "county_officer", siteId: null }

const record = (over: Partial<RecordOwner> = {}): RecordOwner => ({
  siteId: SITE_A,
  createdById: CLERK,
  createdAt: new Date("2026-12-16T05:00:00Z"), // 08:00 Nairobi, same day
  isDeleted: false,
  ...over,
})

const validTrip = {
  tripDate: "2026-12-16",
  arrivalTime: "09:30",
  vehicleId: VEH,
  driverName: "",
  originSubCountyId: SUB,
  originWardId: "",
  siteId: SITE_A,
  loadType: "mixed",
  weightKg: "4,250.5",
  weightMethod: "weighed",
  notes: "",
}

describe("truck trip validation (DQ-01, DQ-02)", () => {
  const schema = truckTripSchema(() => NOW)

  it("accepts a valid trip and normalises values", () => {
    const r = schema.parse(validTrip)
    expect(r.weightKg).toBe("4250.50")
    expect(r.arrivalTime).toBe("09:30")
    expect(r.driverName).toBeNull()
    expect(r.originWardId).toBeNull()
  })

  it("blocks a future date (Nairobi calendar)", () => {
    const r = schema.safeParse({ ...validTrip, tripDate: "2026-12-17" })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.message).toMatch(/future/)
  })

  it("uses Nairobi's date near midnight: 22:30 UTC is already tomorrow there", () => {
    const late = truckTripSchema(() => new Date("2026-12-16T22:30:00Z"))
    expect(late.safeParse({ ...validTrip, tripDate: "2026-12-17" }).success).toBe(true)
  })

  it("blocks weight 0, negatives, too many decimals and over the maximum", () => {
    for (const w of ["0", "-5", "12.345", "20000.01", "", "abc"]) {
      expect(schema.safeParse({ ...validTrip, weightKg: w }).success, w).toBe(false)
    }
    expect(schema.safeParse({ ...validTrip, weightKg: "20000" }).success).toBe(true)
  })

  it("requires weighed or estimated: there is no default", () => {
    const r = schema.safeParse({ ...validTrip, weightMethod: "" })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(["weightMethod"])
  })

  it("requires vehicle, origin, destination, load type and a real time", () => {
    for (const k of ["vehicleId", "originSubCountyId", "siteId", "loadType"] as const) {
      expect(schema.safeParse({ ...validTrip, [k]: "" }).success, k).toBe(false)
    }
    expect(schema.safeParse({ ...validTrip, arrivalTime: "25:00" }).success).toBe(false)
  })

  it("weight helper strips commas and a kg suffix", () => {
    expect(weightKg("10000").parse("1,250 kg")).toBe("1250.00")
  })
})

describe("duplicate trips (TRK-03)", () => {
  const existing = [
    { id: "a", vehicleId: VEH, siteId: SITE_A, tripDate: "2026-12-16", arrivalTime: "09:00:00" },
    { id: "b", vehicleId: VEH, siteId: SITE_A, tripDate: "2026-12-16", arrivalTime: "14:00:00" },
    { id: "c", vehicleId: VEH, siteId: SITE_B, tripDate: "2026-12-16", arrivalTime: "09:10:00" },
    { id: "d", vehicleId: VEH, siteId: SITE_A, tripDate: "2026-12-15", arrivalTime: "09:10:00" },
  ]
  const input = { vehicleId: VEH, siteId: SITE_A, tripDate: "2026-12-16", arrivalTime: "09:30" }

  it("matches same vehicle + destination + date within 30 minutes only", () => {
    expect(findDuplicateTrips(input, existing).map((t) => t.id)).toEqual(["a"])
    expect(findDuplicateTrips({ ...input, arrivalTime: "09:31" }, existing)).toEqual([])
  })

  it("ignores the trip being edited", () => {
    expect(findDuplicateTrips({ ...input, id: "a" }, existing)).toEqual([])
  })

  it("builds a warning that names the times", () => {
    expect(duplicateWarning([{ arrivalTime: "09:00:00" }])?.message).toMatch(/09:00/)
    expect(duplicateWarning([])).toBeNull()
  })

  it("minutesApart works both ways", () => {
    expect(minutesApart("09:00", "09:30:00")).toBe(30)
    expect(minutesApart("10:15", "09:45")).toBe(30)
  })
})

describe("warnings (§7.1)", () => {
  it("warns above the vehicle capacity, not at it", () => {
    expect(capacityWarning("7000.01", "7000.00")?.kind).toBe("over_capacity")
    expect(capacityWarning("7000.00", "7000.00")).toBeNull()
    expect(capacityWarning("9000.00", null)).toBeNull()
  })

  it("warns data clerks only about dates more than 31 days back", () => {
    expect(oldDateWarning("2026-11-15", "data_clerk", NOW)).toBeNull()
    expect(oldDateWarning("2026-11-14", "data_clerk", NOW)?.kind).toBe("old_date")
    expect(oldDateWarning("2026-01-01", "mrf_supervisor", NOW)).toBeNull()
    expect(oldDateWarning("2026-01-01", "sys_admin", NOW)).toBeNull()
  })
})

describe("editing rules (§7.2)", () => {
  it("a clerk edits their own record on the same day", () => {
    expect(canEditRecord(clerk, record(), NOW)).toEqual({ allowed: true, needsReason: false })
  })

  it("a clerk can't edit their own record the next day; the supervisor can", () => {
    const tomorrow = new Date("2026-12-17T07:00:00Z")
    expect(canEditRecord(clerk, record(), tomorrow).allowed).toBe(false)
    expect(canEditRecord(supervisor, record(), tomorrow)).toEqual({ allowed: true, needsReason: false })
  })

  it("uses Nairobi days: entered 23:30 Nairobi, still the same day at 23:50", () => {
    const entered = new Date("2026-12-16T20:30:00Z")
    expect(canEditRecord(clerk, record({ createdAt: entered }), new Date("2026-12-16T20:50:00Z")).allowed).toBe(true)
    expect(canEditRecord(clerk, record({ createdAt: entered }), new Date("2026-12-16T21:10:00Z")).allowed).toBe(false)
  })

  it("a clerk can't edit someone else's record", () => {
    expect(canEditRecord(clerk, record({ createdById: OTHER }), NOW).allowed).toBe(false)
  })

  it("site-bound users can't edit another site's records", () => {
    expect(canEditRecord(clerk, record({ siteId: SITE_B }), NOW).allowed).toBe(false)
    expect(canEditRecord(supervisor, record({ siteId: SITE_B }), NOW).allowed).toBe(false)
  })

  it("an administrator edits anything, with a reason", () => {
    expect(canEditRecord(admin, record({ siteId: SITE_B, createdById: CLERK }), NOW)).toEqual({ allowed: true, needsReason: true })
  })

  it("county officers can't edit", () => {
    expect(canEditRecord(officer, record(), NOW).allowed).toBe(false)
  })

  it("deleting always needs a reason; deleted records can't be edited; only admins restore", () => {
    expect(canDeleteRecord(clerk, record(), NOW)).toEqual({ allowed: true, needsReason: true })
    expect(canEditRecord(admin, record({ isDeleted: true }), NOW).allowed).toBe(false)
    expect(canRestoreRecord(admin, record({ isDeleted: true }))).toBe(true)
    expect(canRestoreRecord(supervisor, record({ isDeleted: true }))).toBe(false)
    expect(canRestoreRecord(admin, record())).toBe(false)
  })

  it("site-bound users always record at their own site", () => {
    expect(siteForNewRecord(clerk, SITE_B)).toBe(SITE_A)
    expect(siteForNewRecord(admin, SITE_B)).toBe(SITE_B)
  })
})

describe("list params", () => {
  it("reads filters and ignores junk", () => {
    const p = parseTripParams({ from: "2026-12-10", to: "2026-12-01", vehicle: VEH, site: "x", load: "nope", page: "-3" })
    expect(p).toMatchObject({ from: "2026-12-01", to: "2026-12-10", vehicleId: VEH, siteId: null, loadType: null, page: 1 })
  })

  it("parses URLSearchParams the same as a record", () => {
    const sp = new URLSearchParams({ from: "2026-12-01", page: "2", deleted: "1" })
    expect(parseBaseParams(sp)).toEqual({ from: "2026-12-01", to: null, siteId: null, page: 2, deleted: true })
  })

  it("builds query strings without blanks", () => {
    expect(toQueryString({ from: "2026-12-01", to: null, site: "", deleted: false, page: 2 })).toBe("?from=2026-12-01&page=2")
    expect(toQueryString({})).toBe("")
  })
})

describe("CSV export (RPT-02)", () => {
  type Row = { date: string; name: string; kg: string; note: string | null }
  const cols: ExportColumn<Row>[] = [
    { header: "Date", kind: "date", value: (r) => r.date },
    { header: "Name", value: (r) => r.name },
    { header: "Weight (kg)", kind: "kg", value: (r) => r.kg },
    { header: "Notes", value: (r) => r.note },
  ]

  it("has a BOM, readable headers, DD/MM/YYYY dates and numeric weights", () => {
    const csv = toCsv(cols, [{ date: "2026-12-05", name: "KAA 123B", kg: "4250.50", note: null }])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.slice(1).split("\r\n")).toEqual(["Date,Name,Weight (kg),Notes", "05/12/2026,KAA 123B,4250.5,", ""])
  })

  it("quotes commas and quotes, and defuses formulas", () => {
    const csv = toCsv(cols, [{ date: "2026-12-05", name: 'Big "Blue", truck', kg: "1", note: "=HYPERLINK(1)" }])
    expect(csv).toContain('"Big ""Blue"", truck"')
    expect(csv).toContain("'=HYPERLINK(1)")
  })

  it("names files by range", () => {
    expect(exportFileName("truck-trips", "2026-12-01", null, "csv")).toBe("truck-trips_2026-12-01_to_today.csv")
    expect(exportFileName("truck-trips", null, null, "xlsx")).toBe("truck-trips.xlsx")
  })
})

/**
 * DQ-04 guard: Drizzle has no default scopes, so every read of an operational table
 * must say how it handles soft-deleted rows. Any `.from(truckTrip)` in a query module
 * must sit in a statement that uses notDeleted / recordScope / a *Where() helper.
 */
describe("soft-deleted rows are excluded on every query path", () => {
  const files: string[] = []
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f)
      if (statSync(p).isDirectory()) walk(p)
      else if (/\.(ts|tsx)$/.test(f)) files.push(p)
    }
  }
  walk(join(__dirname, "../../src"))

  it("finds the record queries", () => {
    for (const dir of ["trips", "intake", "disposal", "sorting", "sales", "deliveries", "payments", "members"]) expect(files.some((f) => f.includes(dir)), dir).toBe(true)
  })

  for (const file of files) {
    const src = readFileSync(file, "utf8")
    // Writes by id (update/insert) are fine; check selects.
    const statements = src.split(/\n\s*\n/).filter((s) => /\.from\((truckTrip|intakeLoad|disposal|sortingBatch|sortingLine|sale|saleLine|memberDelivery|memberPayment)\)/.test(s))
    if (statements.length === 0) continue
    it(file.replace(/.*src[\\/]/, "src/"), () => {
      for (const s of statements) {
        expect(/notDeleted|recordScope|tripWhere|intakeWhere|disposalWhere|sortingWhere|saleWhere|deliveryWhere|paymentWhere/.test(s), s.slice(0, 200)).toBe(true)
      }
    })
  }
})
