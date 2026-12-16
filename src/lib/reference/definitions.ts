/**
 * The six reference lists (requirements §6.1, ADM-06): what each one is called,
 * which fields its form has, which columns its list shows, and how its input is
 * validated. Pure module: used by the client screens, the server actions and tests.
 */
import { z } from "zod"
import { normalizePhone } from "@/lib/auth/credentials"
import { compareDecimal, isDecimal, toDecimal } from "@/lib/decimal"

/* ------------------------------------------------------------------ */
/* Enum labels                                                         */
/* ------------------------------------------------------------------ */

export const SITE_TYPES = ["mrf", "dumpsite", "collection_point", "office"] as const
export const SITE_TYPE_LABELS: Record<(typeof SITE_TYPES)[number], string> = {
  mrf: "MRF",
  dumpsite: "Dumpsite",
  collection_point: "Collection point",
  office: "Office",
}

export const MATERIAL_GROUPS = ["organic", "paper", "plastics", "glass", "metals", "other", "residual"] as const
export const MATERIAL_GROUP_LABELS: Record<(typeof MATERIAL_GROUPS)[number], string> = {
  organic: "Organic",
  paper: "Paper",
  plastics: "Plastics",
  glass: "Glass",
  metals: "Metals",
  other: "Other",
  residual: "Residual",
}

export const VEHICLE_TYPES = ["truck", "tractor", "tuk_tuk", "handcart", "other"] as const
export const VEHICLE_TYPE_LABELS: Record<(typeof VEHICLE_TYPES)[number], string> = {
  truck: "Truck",
  tractor: "Tractor",
  tuk_tuk: "Tuk-tuk",
  handcart: "Handcart",
  other: "Other",
}

export const VEHICLE_OWNERS = ["county", "cbo", "private", "cooperative"] as const
export const VEHICLE_OWNER_LABELS: Record<(typeof VEHICLE_OWNERS)[number], string> = {
  county: "County",
  cbo: "CBO",
  private: "Private",
  cooperative: "Cooperative",
}

export const BUYER_TYPES = ["recycler", "aggregator", "pro", "composter", "other"] as const
export const BUYER_TYPE_LABELS: Record<(typeof BUYER_TYPES)[number], string> = {
  recycler: "Recycler",
  aggregator: "Aggregator",
  pro: "PRO",
  composter: "Composter",
  other: "Other",
}

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))

/* ------------------------------------------------------------------ */
/* Normalising helpers                                                 */
/* ------------------------------------------------------------------ */

/** "kbz 123a" / "KBZ-123A" → "KBZ123A" (how registrations are stored). */
export function normalizeRegistration(value: string): string {
  return value.toUpperCase().replace(/[\s-]+/g, "")
}

/** "KBZ123A" → "KBZ 123A" for display (Kenyan plates: 3 letters, then the rest). */
export function formatRegistration(value: string): string {
  const m = /^([A-Z]{3})(\d{3}[A-Z]?)$/.exec(value)
  return m ? `${m[1]} ${m[2]}` : value
}

const KRA_PIN_RE = /^[A-Z]\d{9}[A-Z]$/
const GPS_RE = /^-?\d{1,3}(\.\d{1,6})?$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/* ------------------------------------------------------------------ */
/* Zod pieces (all inputs arrive as strings from FormData)             */
/* ------------------------------------------------------------------ */

const blankToNull = z
  .string()
  .optional()
  .transform((v) => {
    const t = (v ?? "").trim()
    return t === "" ? null : t
  })

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(2, `Enter the ${label}.`)
    .max(80, `Keep the ${label} under 80 characters.`)
    .transform((v) => v.replace(/\s+/g, " "))

const optionalId = (message: string) =>
  blankToNull.refine((v) => v === null || UUID_RE.test(v), { message })

const requiredId = (message: string) => z.string().trim().regex(UUID_RE, message)

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true")

const gps = (label: string, max: number) =>
  blankToNull.refine((v) => v === null || (GPS_RE.test(v) && Math.abs(Number(v)) <= max), {
    message: `${label} must be a number between -${max} and ${max}, e.g. ${max === 90 ? "-3.396" : "38.556"}.`,
  })

export const subCountySchema = z.object({ name: name("sub-county name") })

export const wardSchema = z.object({
  name: name("ward name"),
  subCountyId: requiredId("Choose the sub-county."),
})

export const siteSchema = z
  .object({
    name: name("site name"),
    type: z.enum(SITE_TYPES, { errorMap: () => ({ message: "Choose the site type." }) }),
    subCountyId: optionalId("Choose a sub-county from the list."),
    wardId: optionalId("Choose a ward from the list."),
    gpsLat: gps("Latitude", 90),
    gpsLng: gps("Longitude", 180),
  })
  .superRefine((v, ctx) => {
    if (v.wardId && !v.subCountyId) {
      ctx.addIssue({ code: "custom", path: ["subCountyId"], message: "Choose the sub-county the ward is in." })
    }
    if ((v.gpsLat === null) !== (v.gpsLng === null)) {
      ctx.addIssue({
        code: "custom",
        path: [v.gpsLat === null ? "gpsLat" : "gpsLng"],
        message: "Enter both latitude and longitude, or neither.",
      })
    }
  })

export const materialSchema = z.object({
  code: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .refine((v) => /^[A-Z0-9]{2,8}$/.test(v), { message: "2–8 letters or numbers, e.g. PET." }),
  name: name("material name"),
  nameSw: blankToNull,
  group: z.enum(MATERIAL_GROUPS, { errorMap: () => ({ message: "Choose the group." }) }),
  isRecyclable: checkbox,
  isOrganic: checkbox,
  sortOrder: z
    .string()
    .trim()
    .transform((v) => (v === "" ? "0" : v))
    .refine((v) => /^\d{1,3}$/.test(v), { message: "A whole number from 0 to 999." })
    .transform(Number),
})

export const MAX_VEHICLE_CAPACITY_KG = "100000"

export const vehicleSchema = z.object({
  registration: z
    .string()
    .transform(normalizeRegistration)
    .refine((v) => /^[A-Z0-9]{3,12}$/.test(v), { message: "Enter the registration, e.g. KBZ 123A." }),
  type: z.enum(VEHICLE_TYPES, { errorMap: () => ({ message: "Choose the vehicle type." }) }),
  owner: z.enum(VEHICLE_OWNERS, { errorMap: () => ({ message: "Choose who owns it." }) }),
  capacityKg: blankToNull
    .transform((v) => (v === null ? null : v.replace(/,/g, "")))
    .refine(
      (v) =>
        v === null ||
        (isDecimal(v) && compareDecimal(v, "0") > 0 && compareDecimal(v, MAX_VEHICLE_CAPACITY_KG) <= 0),
      { message: "Capacity in kg: more than 0 and at most 100,000, up to 2 decimals." }
    )
    .transform((v) => (v === null ? null : toDecimal(v))),
})

export const buyerSchema = z.object({
  name: name("buyer name"),
  type: z.enum(BUYER_TYPES, { errorMap: () => ({ message: "Choose the buyer type." }) }),
  contactPerson: blankToNull,
  phone: blankToNull.transform((v, ctx) => {
    if (v === null) return null
    const phone = normalizePhone(v)
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Enter a phone number like 0712 345 678." })
      return z.NEVER
    }
    return phone
  }),
  kraPin: blankToNull
    .transform((v) => (v === null ? null : v.toUpperCase()))
    .refine((v) => v === null || KRA_PIN_RE.test(v), { message: "A KRA PIN looks like A123456789B." }),
  /** Comma-separated material ids (from the checkbox group). */
  materialIds: z
    .string()
    .optional()
    .transform((v) => (v ?? "").split(",").map((s) => s.trim()).filter(Boolean))
    .refine((ids) => ids.every((id) => UUID_RE.test(id)), { message: "Choose materials from the list." })
    .transform((ids) => [...new Set(ids)]),
})

/* ------------------------------------------------------------------ */
/* List definitions (what the screens render)                          */
/* ------------------------------------------------------------------ */

/** Lists of choices that come from the database, filled in by the page. */
export type OptionSource = "subCounties" | "wards" | "materials"

export interface FieldDef {
  name: string
  label: string
  kind: "text" | "select" | "decimal" | "checkbox" | "materials"
  optional?: boolean
  hint?: string
  placeholder?: string
  /** Fixed choices for a select. */
  options?: { value: string; label: string }[]
  /** Choices loaded from the database. */
  optionsFrom?: OptionSource
  /** For wards: only show options whose `parent` matches this field's value. */
  filterBy?: string
  /** Take the full row in the two-column form. */
  wide?: boolean
}

export interface ColumnDef {
  key: string
  label: string
  /** Main column: bold, and holds the secondary line on phones. */
  primary?: boolean
  mono?: boolean
  numeric?: boolean
}

export interface ReferenceDefinition {
  slug: ReferenceSlug
  /** `model` in the audit log. */
  model: string
  title: string
  singular: string
  description: string
  searchPlaceholder: string
  fields: FieldDef[]
  columns: ColumnDef[]
}

export const REFERENCE_SLUGS = ["sub-counties", "wards", "sites", "materials", "vehicles", "buyers"] as const
export type ReferenceSlug = (typeof REFERENCE_SLUGS)[number]

export function isReferenceSlug(value: unknown): value is ReferenceSlug {
  return typeof value === "string" && (REFERENCE_SLUGS as readonly string[]).includes(value)
}

export const REFERENCE_DEFINITIONS: Record<ReferenceSlug, ReferenceDefinition> = {
  "sub-counties": {
    slug: "sub-counties",
    model: "sub_county",
    title: "Sub-counties",
    singular: "sub-county",
    description: "The four sub-counties of Taita Taveta. Wards and sites belong to one.",
    searchPlaceholder: "Search sub-counties",
    fields: [{ name: "name", label: "Name", kind: "text", wide: true }],
    columns: [
      { key: "name", label: "Name", primary: true },
      { key: "wards", label: "Wards", numeric: true },
      { key: "sites", label: "Sites", numeric: true },
    ],
  },
  wards: {
    slug: "wards",
    model: "ward",
    title: "Wards",
    singular: "ward",
    description: "Wards inside each sub-county. Used to place sites and collection points.",
    searchPlaceholder: "Search wards",
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "subCountyId", label: "Sub-county", kind: "select", optionsFrom: "subCounties" },
    ],
    columns: [
      { key: "name", label: "Name", primary: true },
      { key: "subCounty", label: "Sub-county" },
    ],
  },
  sites: {
    slug: "sites",
    model: "site",
    title: "Sites",
    singular: "site",
    description: "Places where waste is recorded: the MRF, dumpsites, collection points. Clerks and supervisors are linked to one site.",
    searchPlaceholder: "Search sites",
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "type", label: "Type", kind: "select", options: options(SITE_TYPE_LABELS) },
      { name: "subCountyId", label: "Sub-county", kind: "select", optionsFrom: "subCounties", optional: true },
      { name: "wardId", label: "Ward", kind: "select", optionsFrom: "wards", filterBy: "subCountyId", optional: true },
      { name: "gpsLat", label: "Latitude", kind: "decimal", optional: true, placeholder: "-3.396000" },
      { name: "gpsLng", label: "Longitude", kind: "decimal", optional: true, placeholder: "38.556000" },
    ],
    columns: [
      { key: "name", label: "Name", primary: true },
      { key: "type", label: "Type" },
      { key: "place", label: "Sub-county / ward" },
      { key: "users", label: "Users", numeric: true },
    ],
  },
  materials: {
    slug: "materials",
    model: "material_category",
    title: "Materials",
    singular: "material",
    description: "Material categories used in sorting, sales and reports. The group sets the chart colour.",
    searchPlaceholder: "Search code or name",
    fields: [
      { name: "code", label: "Code", kind: "text", hint: "2–8 letters or numbers, e.g. PET." },
      { name: "name", label: "Name", kind: "text" },
      { name: "nameSw", label: "Name in Swahili", kind: "text", optional: true },
      { name: "group", label: "Group", kind: "select", options: options(MATERIAL_GROUP_LABELS) },
      { name: "sortOrder", label: "Order in lists", kind: "decimal", hint: "Lower numbers come first." },
      { name: "isRecyclable", label: "Recyclable", kind: "checkbox" },
      { name: "isOrganic", label: "Organic", kind: "checkbox" },
    ],
    columns: [
      { key: "code", label: "Code", mono: true },
      { key: "name", label: "Name", primary: true },
      { key: "group", label: "Group" },
      { key: "flags", label: "Recyclable / organic" },
    ],
  },
  vehicles: {
    slug: "vehicles",
    model: "vehicle",
    title: "Vehicles",
    singular: "vehicle",
    description: "Trucks and other vehicles that bring waste. Capacity warns when a trip looks too heavy.",
    searchPlaceholder: "Search registration",
    fields: [
      { name: "registration", label: "Registration", kind: "text", placeholder: "KBZ 123A" },
      { name: "type", label: "Type", kind: "select", options: options(VEHICLE_TYPE_LABELS) },
      { name: "owner", label: "Owner", kind: "select", options: options(VEHICLE_OWNER_LABELS) },
      { name: "capacityKg", label: "Capacity (kg)", kind: "decimal", optional: true },
    ],
    columns: [
      { key: "registration", label: "Registration", primary: true, mono: true },
      { key: "type", label: "Type" },
      { key: "owner", label: "Owner" },
      { key: "capacity", label: "Capacity", numeric: true },
    ],
  },
  buyers: {
    slug: "buyers",
    model: "buyer",
    title: "Buyers",
    singular: "buyer",
    description: "Recyclers, aggregators and others who buy sorted material.",
    searchPlaceholder: "Search buyers",
    fields: [
      { name: "name", label: "Name", kind: "text" },
      { name: "type", label: "Type", kind: "select", options: options(BUYER_TYPE_LABELS) },
      { name: "contactPerson", label: "Contact person", kind: "text", optional: true },
      { name: "phone", label: "Phone number", kind: "text", optional: true, placeholder: "0712 345 678" },
      { name: "kraPin", label: "KRA PIN", kind: "text", optional: true, placeholder: "A123456789B" },
      { name: "materialIds", label: "Materials they buy", kind: "materials", optional: true, wide: true },
    ],
    columns: [
      { key: "name", label: "Name", primary: true },
      { key: "type", label: "Type" },
      { key: "contact", label: "Contact" },
      { key: "materials", label: "Materials" },
    ],
  },
}

/** Schema per list, keyed like the definitions. */
export const REFERENCE_SCHEMAS = {
  "sub-counties": subCountySchema,
  wards: wardSchema,
  sites: siteSchema,
  materials: materialSchema,
  vehicles: vehicleSchema,
  buyers: buyerSchema,
} as const

/** Form state returned by the reference server actions. */
export interface ReferenceFormState {
  ok: boolean
  message?: string
  fieldErrors?: Record<string, string>
  values?: Record<string, string>
}

/** Read the form's fields into plain strings (checkbox groups joined by commas). */
export function referenceFormValues(def: ReferenceDefinition, formData: FormData): Record<string, string> {
  const out: Record<string, string> = {}
  for (const f of def.fields) {
    out[f.name] =
      f.kind === "materials"
        ? formData.getAll(f.name).map(String).join(",")
        : String(formData.get(f.name) ?? "")
  }
  return out
}
