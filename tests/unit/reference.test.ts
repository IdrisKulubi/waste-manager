import { describe, expect, it } from "vitest"
import {
  buyerSchema,
  formatRegistration,
  materialSchema,
  normalizeRegistration,
  REFERENCE_DEFINITIONS,
  REFERENCE_SCHEMAS,
  REFERENCE_SLUGS,
  referenceFormValues,
  siteSchema,
  vehicleSchema,
  wardSchema,
} from "@/lib/reference/definitions"
import { userFieldsSchema } from "@/lib/users/validation"

const ID = "6f1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"
const ID2 = "7a1c2d3e-4a5b-4c6d-8e9f-0a1b2c3d4e5f"

describe("vehicle registration", () => {
  it("is stored without spaces or dashes, upper-case", () => {
    expect(normalizeRegistration(" kbz 123a ")).toBe("KBZ123A")
    expect(normalizeRegistration("KBZ-123A")).toBe("KBZ123A")
  })
  it("is shown with a space after the letters", () => {
    expect(formatRegistration("KBZ123A")).toBe("KBZ 123A")
    expect(formatRegistration("GK123")).toBe("GK123")
  })
})

describe("vehicle form", () => {
  const base = { registration: "kbz 123a", type: "truck", owner: "county", capacityKg: "" }
  it("accepts an empty capacity", () => {
    const r = vehicleSchema.parse(base)
    expect(r).toMatchObject({ registration: "KBZ123A", capacityKg: null })
  })
  it("normalises capacity to 2 decimals and allows thousands separators", () => {
    expect(vehicleSchema.parse({ ...base, capacityKg: "7,000" }).capacityKg).toBe("7000.00")
  })
  it.each(["0", "-5", "100000.01", "12.345", "abc"])("rejects capacity %s", (capacityKg) => {
    expect(vehicleSchema.safeParse({ ...base, capacityKg }).success).toBe(false)
  })
})

describe("site form", () => {
  const base = { name: "MRF", type: "mrf", subCountyId: "", wardId: "", gpsLat: "", gpsLng: "" }
  it("allows no sub-county, ward or GPS", () => {
    expect(siteSchema.parse(base)).toMatchObject({ subCountyId: null, wardId: null, gpsLat: null, gpsLng: null })
  })
  it("needs both GPS values or neither", () => {
    const r = siteSchema.safeParse({ ...base, gpsLat: "-3.396" })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(["gpsLng"])
  })
  it("rejects latitude outside -90..90", () => {
    expect(siteSchema.safeParse({ ...base, gpsLat: "91", gpsLng: "38.5" }).success).toBe(false)
  })
  it("needs a sub-county when a ward is chosen", () => {
    const r = siteSchema.safeParse({ ...base, wardId: ID })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(["subCountyId"])
  })
  it("rejects an unknown type", () => {
    expect(siteSchema.safeParse({ ...base, type: "farm" }).success).toBe(false)
  })
})

describe("ward form", () => {
  it("needs a sub-county", () => {
    expect(wardSchema.safeParse({ name: "Mbololo", subCountyId: "" }).success).toBe(false)
    expect(wardSchema.parse({ name: "  Mbololo  ", subCountyId: ID }).name).toBe("Mbololo")
  })
})

describe("material form", () => {
  const base = { code: "pet", name: "Plastic – PET", nameSw: "", group: "plastics", sortOrder: "30" }
  it("upper-cases the code and reads checkboxes", () => {
    const r = materialSchema.parse({ ...base, isRecyclable: "on" })
    expect(r).toMatchObject({ code: "PET", isRecyclable: true, isOrganic: false, sortOrder: 30, nameSw: null })
  })
  it.each(["P", "TOOLONGCODE", "PE T"])("rejects code %s", (code) => {
    expect(materialSchema.safeParse({ ...base, code }).success).toBe(false)
  })
})

describe("buyer form", () => {
  const base = { name: "Recycler", type: "recycler", contactPerson: "", phone: "", kraPin: "", materialIds: "" }
  it("normalises phone and KRA PIN and de-duplicates materials", () => {
    const r = buyerSchema.parse({ ...base, phone: "0712 345 678", kraPin: "a123456789b", materialIds: `${ID},${ID2},${ID}` })
    expect(r).toMatchObject({ phone: "+254712345678", kraPin: "A123456789B", materialIds: [ID, ID2] })
  })
  it("rejects a malformed KRA PIN", () => {
    expect(buyerSchema.safeParse({ ...base, kraPin: "123" }).success).toBe(false)
  })
})

describe("definitions", () => {
  it("every list has a schema whose fields match the form", () => {
    for (const slug of REFERENCE_SLUGS) {
      const def = REFERENCE_DEFINITIONS[slug]
      const fd = new FormData()
      const values = referenceFormValues(def, fd)
      expect(Object.keys(values).sort()).toEqual(def.fields.map((f) => f.name).sort())
      expect(REFERENCE_SCHEMAS[slug]).toBeDefined()
    }
  })
  it("reads the buyer materials checkbox group as a comma list", () => {
    const fd = new FormData()
    fd.append("materialIds", ID)
    fd.append("materialIds", ID2)
    expect(referenceFormValues(REFERENCE_DEFINITIONS.buyers, fd).materialIds).toBe(`${ID},${ID2}`)
  })
})

describe("user site (ADM-03)", () => {
  const base = { username: "clerk1", fullName: "Clerk One", phone: "", email: "" }
  it("a site-bound user without a site fails validation", () => {
    const r = userFieldsSchema.safeParse({ ...base, role: "data_clerk", siteId: "" })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].path).toEqual(["siteId"])
  })
  it("a site-bound user keeps their site", () => {
    expect(userFieldsSchema.parse({ ...base, role: "mrf_supervisor", siteId: ID }).siteId).toBe(ID)
  })
  it("other roles never keep a site", () => {
    expect(userFieldsSchema.parse({ ...base, role: "county_officer", siteId: ID }).siteId).toBeNull()
  })
})
