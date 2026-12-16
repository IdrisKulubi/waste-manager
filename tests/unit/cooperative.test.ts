import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { APP_ROLES, rolesForPath } from "@/lib/auth/roles"
import { NAV_ITEMS } from "@/lib/nav"
import { deliverySchema, deliveryTotals, deliveryValue, duplicateDeliveryWarning, memberDeliveryBlock } from "@/lib/deliveries/definitions"
import {
  canSeeMemberData,
  canSeeMemberNames,
  importDate,
  MEMBER_DATA_ROLES,
  memberSchema,
  validateImportRows,
  type ImportLookups,
  type ImportRow,
} from "@/lib/members/definitions"
import { memberPaymentSchema, PAYMENT_ROLES, paymentEditDecision } from "@/lib/payments/definitions"

const NOW = new Date("2026-12-16T07:00:00Z")
const SC = "1a1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const SITE = "2b1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const PET = "3c1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const HDPE = "4d1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const MEMBER = "5e1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"

describe("member data access (§3.1, §12.3)", () => {
  it("only the cooperative and system administrators open member lists, payments and their exports", () => {
    for (const path of ["/members", "/members/import", "/members/abc/edit", "/payments", "/payments/new"]) {
      expect([...rolesForPath(path)!].sort(), path).toEqual(["coop_admin", "sys_admin"])
    }
    expect([...MEMBER_DATA_ROLES].sort()).toEqual(["coop_admin", "sys_admin"])
    expect([...PAYMENT_ROLES].sort()).toEqual(["coop_admin", "sys_admin"])
    for (const role of ["county_officer", "viewer", "data_clerk", "mrf_supervisor"] as const) expect(canSeeMemberData(role)).toBe(false)
  })

  it("export routes for members and payments check the same roles", () => {
    const src = (p: string) => readFileSync(join(__dirname, "../../src/app/api", p), "utf8")
    expect(src("export/members/route.ts")).toMatch(/userForApi\(\.\.\.MEMBER_DATA_ROLES\)/)
    expect(src("export/payments/route.ts")).toMatch(/userForApi\(\.\.\.PAYMENT_ROLES\)/)
    expect(src("members/template/route.ts")).toMatch(/userForApi\(\.\.\.MEMBER_DATA_ROLES\)/)
  })

  it("county officers and viewers see delivery totals but no member names", () => {
    expect(rolesForPath("/deliveries")).toContain("county_officer")
    expect(rolesForPath("/deliveries")).not.toContain("viewer")
    expect(rolesForPath("/deliveries/new")).not.toContain("coop_admin")
    expect(canSeeMemberNames("county_officer")).toBe(false)
    expect(canSeeMemberNames("viewer")).toBe(false)
    expect(canSeeMemberNames("data_clerk")).toBe(true)
  })

  it("the nav shows member items only to roles that may open them", () => {
    for (const item of NAV_ITEMS.filter((i) => ["members", "payments", "deliveries"].includes(i.key))) {
      for (const role of item.roles) expect(rolesForPath(item.href), `${item.key} ${role}`).toContain(role)
    }
    expect(APP_ROLES).toContain("coop_admin")
  })
})

describe("member register (MEM-01)", () => {
  const schema = memberSchema(() => NOW)
  const base = {
    fullName: "  Mary   Wanjiku ",
    nationalId: " 1234 5678 ",
    phone: "0712 345 678",
    sex: "female",
    ageBand: "25-34",
    disability: "none",
    subCountyId: SC,
    mainSiteId: SITE,
    materialIds: [PET, PET],
    dateJoined: "2026-12-01",
    status: "active",
    consentGiven: "yes",
    consentDate: "2026-12-01",
    notes: "",
  }

  it("normalises name, ID and phone", () => {
    expect(schema.parse(base)).toMatchObject({ fullName: "Mary Wanjiku", nationalId: "12345678", phone: "+254712345678", materialIds: [PET], consentGiven: true })
  })

  it("consent yes needs a date; consent no drops it", () => {
    expect(schema.safeParse({ ...base, consentDate: "" }).error?.issues[0]?.path).toEqual(["consentDate"])
    expect(schema.parse({ ...base, consentGiven: "no", consentDate: "2026-12-01" })).toMatchObject({ consentGiven: false, consentDate: null })
  })
})

describe("member import (MEM-02)", () => {
  const lookups: ImportLookups = {
    subCounties: new Map([["voi", SC]]),
    sites: new Map([["mrf", SITE]]),
    materials: new Map([["PET", PET], ["HDPE", HDPE]]),
    existingNationalIds: new Set(["99999999"]),
  }
  const good = (n: number): ImportRow => ({
    fullName: `Member ${n}`,
    nationalId: `1000000${n}`,
    sex: n % 2 ? "Female" : "M",
    ageBand: "35-54",
    disability: "No difficulty",
    subCounty: "Voi",
    mainSite: "MRF",
    materials: "pet, HDPE",
    dateJoined: "01/12/2026",
    consentGiven: "Yes",
    consentDate: "2026-12-02",
  })

  it("10 rows with 2 bad ones: 8 ready, 2 with errors, by spreadsheet row", () => {
    const rows = [1, 2, 3, 4, 5, 6, 7, 8].map(good)
    rows.splice(3, 0, { ...good(9), sex: "", subCounty: "Mombasa" }) // row 5
    rows.push({ ...good(10), nationalId: "99999999", consentGiven: "Yes", consentDate: "" }) // row 11
    const res = validateImportRows(rows, lookups, () => NOW)
    expect(res).toHaveLength(10)
    expect(res.filter((r) => r.input)).toHaveLength(8)
    const bad = res.filter((r) => r.errors.length)
    expect(bad.map((r) => r.row)).toEqual([5, 11])
    expect(bad[0]!.errors.join(" ")).toMatch(/Sub-county "Mombasa" is not in the list/)
    expect(bad[0]!.errors.join(" ")).toMatch(/Sex:/)
    expect(bad[1]!.errors.join(" ")).toMatch(/Consent date/)
    expect(res[0]!.input).toMatchObject({ sex: "female", materialIds: [PET, HDPE], dateJoined: "2026-12-01", status: "active" })
    expect(res[1]!.input?.sex).toBe("male")
  })

  it("blank rows are skipped; repeated and existing IDs are errors", () => {
    const res = validateImportRows([good(1), {}, { ...good(2), nationalId: "10000001" }, { ...good(3), nationalId: "9999 9999" }], lookups, () => NOW)
    expect(res.map((r) => r.row)).toEqual([2, 4, 5])
    expect(res[1]!.errors[0]).toMatch(/also on row 2/)
    expect(res[2]!.errors[0]).toMatch(/already in the register/)
  })

  it("unknown material codes are listed", () => {
    expect(validateImportRows([{ ...good(1), materials: "PET, XYZ" }], lookups, () => NOW)[0]!.errors).toEqual(["Unknown material code: XYZ."])
  })

  it("reads DD/MM/YYYY dates", () => {
    expect(importDate("5/1/2026")).toBe("2026-01-05")
    expect(importDate("2026-01-05")).toBe("2026-01-05")
    expect(importDate("31/02/2026")).toBe("31/02/2026")
  })

  it("checking the file saves nothing: the preview action never writes", () => {
    const src = readFileSync(join(__dirname, "../../src/lib/actions/members.ts"), "utf8")
    const preview = src.slice(src.indexOf("export async function previewMemberImport"), src.indexOf("export async function confirmMemberImport"))
    expect(preview).not.toMatch(/insert\(|update\(|transaction\(|audit\(/)
  })
})

describe("member deliveries (DEL-01/02)", () => {
  it("blocks inactive members and members without consent", () => {
    expect(memberDeliveryBlock({ status: "inactive", consentGiven: true, fullName: "A" })).toMatch(/not an active member/)
    expect(memberDeliveryBlock({ status: "left", consentGiven: true, fullName: "A" })).toMatch(/not an active member/)
    expect(memberDeliveryBlock({ status: "active", consentGiven: false, fullName: "A" })).toMatch(/no consent/)
    expect(memberDeliveryBlock({ status: "active", consentGiven: true, fullName: "A" })).toBeNull()
    expect(memberDeliveryBlock(null)).toMatch(/Choose a member/)
  })

  it("value = kg × rate (decimal-safe); no rate, no value", () => {
    expect(deliveryValue("12.35", "18.50")).toBe("228.48")
    expect(deliveryValue("12.35", null)).toBeNull()
    expect(deliveryTotals([{ weightKg: "0.10", rateKesPerKg: "0.20" }, { weightKg: "5.00", rateKesPerKg: null }])).toEqual({ kg: "5.10", valueKes: "0.02" })
  })

  it("several materials for one member in one go; ≤ 1,000 kg per line; same material twice is an error", () => {
    const schema = deliverySchema(() => NOW)
    const base = { deliveryDate: "2026-12-16", siteId: SITE, memberId: MEMBER, intakeLoadId: "", notes: "" }
    const line = (materialId: string, weightKg = "10") => ({ materialId, weightKg, weightMethod: "weighed", rateKesPerKg: "" })
    expect(schema.parse({ ...base, lines: [line(PET), line(HDPE)] }).lines).toHaveLength(2)
    expect(schema.safeParse({ ...base, lines: [line(PET, "1000.01")] }).error?.issues[0]?.path).toEqual(["lines", 0, "weightKg"])
    expect(schema.safeParse({ ...base, lines: [line(PET), line(PET)] }).error?.issues[0]?.path).toEqual(["lines", 1, "materialId"])
    expect(deliverySchema(() => NOW, 1).safeParse({ ...base, lines: [line(PET), line(HDPE)] }).success).toBe(false)
  })

  it("duplicate: same member + material + date + weight is a warning", () => {
    expect(duplicateDeliveryWarning([{ materialName: "PET", weightKg: "10.00" }])?.message).toMatch(/PET 10 kg/)
    expect(duplicateDeliveryWarning([])).toBeNull()
  })
})

describe("payments to members (MEM-04)", () => {
  const schema = memberPaymentSchema(() => NOW)
  const base = { paymentDate: "2026-12-16", memberId: MEMBER, amountKes: "1,500", method: "mpesa", reference: "", periodStart: "2026-12-01", periodEnd: "2026-12-15", notes: "" }
  it("amount > 0; the period can't end before it starts", () => {
    expect(schema.parse(base).amountKes).toBe("1500.00")
    expect(schema.safeParse({ ...base, amountKes: "0" }).success).toBe(false)
    expect(schema.safeParse({ ...base, periodEnd: "2026-11-30" }).error?.issues[0]?.path).toEqual(["periodEnd"])
  })
  it("coop admin edits freely; the system administrator gives a reason; others can't", () => {
    expect(paymentEditDecision("coop_admin", false)).toEqual({ allowed: true, needsReason: false })
    expect(paymentEditDecision("sys_admin", false)).toEqual({ allowed: true, needsReason: true })
    expect(paymentEditDecision("data_clerk", false).allowed).toBe(false)
    expect(paymentEditDecision("coop_admin", true).allowed).toBe(false)
  })
})
