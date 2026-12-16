import { describe, expect, it } from "vitest"
import { toCsv, type ExportColumn } from "@/lib/records/csv"
import { issuesToErrors, readLines, repeatedMaterials } from "@/lib/records/lines"
import {
  computeSaleTotals,
  duplicateSaleWarning,
  highPriceWarning,
  normaliseReference,
  SALE_LINE_FIELDS,
  saleSchema,
} from "@/lib/sales/definitions"
import { overIntakeWarning, SORTING_LINE_FIELDS, sortingSchema, sortingSummary } from "@/lib/sorting/definitions"

const MRF = "6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const BUYER = "7a1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const PET = "8b1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const HDPE = "9c1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const NOW = new Date("2026-12-16T07:00:00Z")

function form(entries: [string, string][]) {
  const fd = new FormData()
  for (const [k, v] of entries) fd.append(k, v)
  return fd
}

describe("line rows from the form", () => {
  it("reads parallel arrays and drops fully blank rows", () => {
    const fd = form([
      ["lineMaterial", PET], ["lineKg", "120"], ["lineMethod", "weighed"],
      ["lineMaterial", ""], ["lineKg", ""], ["lineMethod", ""],
      ["lineMaterial", HDPE], ["lineKg", "40.5"], ["lineMethod", ""],
    ])
    expect(readLines(fd, SORTING_LINE_FIELDS)).toEqual([
      { materialId: PET, weightKg: "120", weightMethod: "weighed" },
      { materialId: HDPE, weightKg: "40.5", weightMethod: "" },
    ])
  })

  it("finds repeated materials", () => {
    expect(repeatedMaterials([{ materialId: PET }, { materialId: HDPE }, { materialId: PET }])).toEqual([2])
  })
})

describe("sorting batch (SRT-01)", () => {
  const schema = sortingSchema(() => NOW)
  const base = { sortDate: "2026-12-16", siteId: MRF, intakeLoadId: "", residualKg: "", residualMethod: "", notes: "" }

  it("no lines and zero residual is an error", () => {
    const r = schema.safeParse({ ...base, residualKg: "0", lines: [] })
    expect(r.success).toBe(false)
    expect(issuesToErrors(r.error!)).toHaveProperty("lines")
  })

  it("residual only is fine, but needs weighed/estimated", () => {
    expect(schema.safeParse({ ...base, residualKg: "80", lines: [] }).error?.issues[0]?.path).toEqual(["residualMethod"])
    expect(schema.parse({ ...base, residualKg: "80", residualMethod: "estimated", lines: [] })).toMatchObject({ residualKg: "80.00", residualMethod: "estimated" })
  })

  it("blank residual means 0, and its method is dropped", () => {
    const r = schema.parse({ ...base, residualMethod: "weighed", lines: [{ materialId: PET, weightKg: "10", weightMethod: "weighed" }] })
    expect(r.residualKg).toBe("0.00")
    expect(r.residualMethod).toBeNull()
  })

  it("line errors are keyed by line and field", () => {
    const r = schema.safeParse({
      ...base,
      lines: [
        { materialId: PET, weightKg: "0", weightMethod: "weighed" },
        { materialId: HDPE, weightKg: "5", weightMethod: "" },
      ],
    })
    expect(Object.keys(issuesToErrors(r.error!)).sort()).toEqual(["lines.0.weightKg", "lines.1.weightMethod"])
  })

  it("the same material twice is an error on the repeat", () => {
    const line = { materialId: PET, weightKg: "5", weightMethod: "weighed" }
    const r = schema.safeParse({ ...base, lines: [line, line] })
    expect(Object.keys(issuesToErrors(r.error!))).toEqual(["lines.1.materialId"])
  })

  it("summary: recovered, residual and recovery rate", () => {
    const s = sortingSummary([{ weightKg: "300.00" }, { weightKg: "100.00" }], "100")
    expect(s).toMatchObject({ recovered: "400.00", residual: "100.00" })
    expect(s.rate).toBeCloseTo(0.8)
    expect(sortingSummary([], "0").rate).toBeNull()
  })
})

describe("sorted more than the linked intake", () => {
  it("warns only when this batch plus earlier batches exceed the intake", () => {
    expect(overIntakeWarning("400.00", "0", "400.00")).toBeNull()
    expect(overIntakeWarning("1292.00", "0", "400.00")?.message).toMatch(/1,292 kg.*400 kg/)
    expect(overIntakeWarning("250.00", "200.00", "400.00")?.message).toMatch(/200 kg already sorted/)
  })
})

describe("sale (SAL-01)", () => {
  const schema = saleSchema(() => NOW)
  const base = { saleDate: "2026-12-16", siteId: MRF, buyerId: BUYER, referenceNo: " inv-001 ", paymentStatus: "paid", paymentMethod: "mpesa", notes: "" }
  const lines = [
    { materialId: PET, weightKg: "12.35", priceKesPerKg: "18.50" },
    { materialId: HDPE, weightKg: "0.1", priceKesPerKg: "0.2" },
  ]

  it("total = Σ line totals, decimal-safe (no 0.1 + 0.2 drift)", () => {
    const r = schema.parse({ ...base, lines })
    const t = computeSaleTotals(r.lines)
    expect(t.lines.map((l) => l.lineTotalKes)).toEqual(["228.48", "0.02"])
    expect(t.totalKes).toBe("228.50")
  })

  it("needs at least one line", () => {
    expect(issuesToErrors(schema.safeParse({ ...base, lines: [] }).error!)).toHaveProperty("lines")
  })

  it("paid needs a method; pending doesn't", () => {
    expect(schema.safeParse({ ...base, paymentMethod: "", lines }).error?.issues[0]?.path).toEqual(["paymentMethod"])
    expect(schema.parse({ ...base, paymentStatus: "pending", paymentMethod: "", lines }).paymentMethod).toBeNull()
  })

  it("price must be > 0; above 500/kg is a warning, not an error", () => {
    expect(schema.safeParse({ ...base, lines: [{ ...lines[0]!, priceKesPerKg: "0" }] }).success).toBe(false)
    const r = schema.parse({ ...base, lines: [{ ...lines[0]!, priceKesPerKg: "650" }] })
    expect(highPriceWarning(r.lines, () => "PET")?.message).toMatch(/PET at KES 650/)
    expect(highPriceWarning([{ priceKesPerKg: "500.00" }], () => "PET")).toBeNull()
  })

  it("duplicate reference: same buyer + reference, ignoring case and spaces", () => {
    expect(normaliseReference(" inv - 001 ")).toBe("INV-001")
    expect(normaliseReference("   ")).toBeNull()
    expect(duplicateSaleWarning([{ saleDate: "2026-12-10" }])?.message).toMatch(/10\/12\/2026/)
    expect(duplicateSaleWarning([])).toBeNull()
  })

  it("reads sale lines from the form", () => {
    const fd = form([["lineMaterial", PET], ["lineKg", "10"], ["linePrice", "20"]])
    expect(readLines(fd, SALE_LINE_FIELDS)).toEqual([{ materialId: PET, weightKg: "10", priceKesPerKg: "20" }])
  })
})

describe("line-level export", () => {
  it("has one row per material line", () => {
    type Line = { material: string; kg: string }
    const cols: ExportColumn<Line>[] = [
      { header: "Material", value: (r) => r.material },
      { header: "Weight (kg)", kind: "kg", value: (r) => r.kg },
    ]
    const rows = [{ material: "PET", kg: "10" }, { material: "HDPE", kg: "5" }]
    const lines = toCsv(cols, rows).slice(1).trimEnd().split("\r\n")
    expect(lines).toEqual(["Material,Weight (kg)", "PET,10", "HDPE,5"])
  })
})
