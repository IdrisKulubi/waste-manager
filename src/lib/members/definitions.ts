/**
 * Cooperative member register (MEM-01..03; §12.3 data protection). Pure module:
 * labels, the member schema, list filters and the Excel import row checks.
 */
import { z } from "zod"
import type { AppRole } from "@/lib/auth/roles"
import { normalizePhone } from "@/lib/auth/credentials"
import { readEnum, readId, readParam, type RawParams } from "@/lib/records/list-params"
import { optionalText, recordDate, requiredId } from "@/lib/records/rules"
import { isDateString, todayNairobi } from "@/lib/time"

/* ------------------------------------------------------------------ access */

/** §12.3: only these roles see member personal data (names, IDs, phones) or member lists. */
export const MEMBER_DATA_ROLES = ["coop_admin", "sys_admin"] as const satisfies readonly AppRole[]
export function canSeeMemberData(role: AppRole): boolean {
  return (MEMBER_DATA_ROLES as readonly AppRole[]).includes(role)
}
/** Name + member number (in pickers and delivery lists). County officers and viewers see aggregates only. */
export function canSeeMemberNames(role: AppRole): boolean {
  return role !== "county_officer" && role !== "viewer"
}

/* ------------------------------------------------------------------ labels */

export const SEXES = ["female", "male", "prefer_not_to_say"] as const
export type Sex = (typeof SEXES)[number]
export const SEX_LABELS: Record<Sex, string> = { female: "Female", male: "Male", prefer_not_to_say: "Prefer not to say" }

export const AGE_BANDS = ["18-24", "25-34", "35-54", "55+"] as const
export type AgeBand = (typeof AGE_BANDS)[number]

/** Washington Group: "Do you have difficulty seeing, hearing, walking, remembering, self-care or communicating?" */
export const DISABILITIES = ["none", "some", "a_lot", "cannot"] as const
export type Disability = (typeof DISABILITIES)[number]
export const DISABILITY_LABELS: Record<Disability, string> = {
  none: "No difficulty",
  some: "Some difficulty",
  a_lot: "A lot of difficulty",
  cannot: "Cannot do at all",
}

export const MEMBER_STATUSES = ["active", "inactive", "left"] as const
export type MemberStatus = (typeof MEMBER_STATUSES)[number]
export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = { active: "Active", inactive: "Inactive", left: "Left" }

export const PRIVACY_NOTICE =
  "Member details are collected by the County and the cooperative to register members, record their deliveries and payments, and report totals. Only the cooperative administrator and the system administrator see names, ID and phone numbers; County officers and partners see totals only. Members can ask to see or correct their data."

/* ------------------------------------------------------------------ schema */

export const MEMBER_FIELDS = [
  "fullName",
  "nationalId",
  "phone",
  "sex",
  "ageBand",
  "disability",
  "subCountyId",
  "mainSiteId",
  "dateJoined",
  "status",
  "consentGiven",
  "consentDate",
  "notes",
] as const

const phone = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null
    const p = normalizePhone(v)
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Enter a phone number like 0712 345 678." })
      return z.NEVER
    }
    return p
  })

const nationalId = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s+/g, "").toUpperCase())
  .refine((v) => v === "" || /^[A-Z0-9]{5,20}$/.test(v), "An ID number is 5–20 letters or digits.")
  .transform((v) => (v === "" ? null : v))

const enumOf = <T extends string>(values: readonly [T, ...T[]], message: string) => z.enum(values, { errorMap: () => ({ message }) })

export const memberSchema = (now: () => Date = () => new Date()) =>
  z
    .object({
      fullName: z
        .string()
        .trim()
        .transform((v) => v.replace(/\s+/g, " "))
        .refine((v) => v.length >= 2, "Enter the member's full name.")
        .refine((v) => v.length <= 100, "The name can be at most 100 characters."),
      nationalId,
      phone,
      sex: enumOf(SEXES, "Choose female, male or prefer not to say."),
      ageBand: enumOf(AGE_BANDS, "Choose the age band."),
      disability: enumOf(DISABILITIES, "Choose the answer to the difficulty question."),
      subCountyId: requiredId("Choose the sub-county."),
      mainSiteId: requiredId("Choose the main site."),
      materialIds: z.array(z.string().uuid("Choose materials from the list.")).max(30),
      dateJoined: recordDate("Date joined", now),
      status: enumOf(MEMBER_STATUSES, "Choose active, inactive or left."),
      consentGiven: z.enum(["yes", "no"], { errorMap: () => ({ message: "Say whether consent was recorded." }) }),
      consentDate: z.string().trim(),
      notes: optionalText(1000, "Notes"),
    })
    .superRefine((v, ctx) => {
      if (v.consentGiven === "yes") {
        if (!isDateString(v.consentDate)) ctx.addIssue({ code: "custom", path: ["consentDate"], message: "Enter the date consent was given." })
        else if (v.consentDate > todayNairobi(now())) ctx.addIssue({ code: "custom", path: ["consentDate"], message: "The consent date can't be in the future." })
      }
    })
    .transform((v) => ({
      ...v,
      materialIds: [...new Set(v.materialIds)],
      consentGiven: v.consentGiven === "yes",
      consentDate: v.consentGiven === "yes" ? v.consentDate : null,
    }))

export type MemberInput = z.output<ReturnType<typeof memberSchema>>

/* ------------------------------------------------------------ list filters */

export interface MemberListParams {
  q: string
  status: MemberStatus | null
  siteId: string | null
  subCountyId: string | null
  consent: "yes" | "no" | null
  page: number
}

export function parseMemberParams(params: RawParams): MemberListParams {
  const page = Number.parseInt(readParam(params, "page"), 10)
  return {
    q: readParam(params, "q").slice(0, 60),
    status: readEnum(params, "status", MEMBER_STATUSES),
    siteId: readId(params, "site"),
    subCountyId: readId(params, "subcounty"),
    consent: readEnum(params, "consent", ["yes", "no"] as const),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  }
}

export function memberParamsToQuery(p: MemberListParams) {
  return { q: p.q || null, status: p.status, site: p.siteId, subcounty: p.subCountyId, consent: p.consent }
}

/* ---------------------------------------------------------------- import */

/** Columns of the Excel template, in order (MEM-02). */
export const IMPORT_COLUMNS = [
  { key: "fullName", header: "Full name", required: true, hint: "As on the ID" },
  { key: "nationalId", header: "National ID", required: false, hint: "Optional" },
  { key: "phone", header: "Phone", required: false, hint: "e.g. 0712 345 678" },
  { key: "sex", header: "Sex", required: true, hint: "Female, Male or Prefer not to say" },
  { key: "ageBand", header: "Age band", required: true, hint: "18-24, 25-34, 35-54 or 55+" },
  { key: "disability", header: "Difficulty (disability)", required: true, hint: "No difficulty, Some difficulty, A lot of difficulty or Cannot do at all" },
  { key: "subCounty", header: "Sub-county", required: true, hint: "Name as in the Lists sheet" },
  { key: "mainSite", header: "Main site", required: true, hint: "Name as in the Lists sheet" },
  { key: "materials", header: "Materials (codes)", required: false, hint: "Codes separated by commas, e.g. PET, HDPE" },
  { key: "dateJoined", header: "Date joined", required: true, hint: "DD/MM/YYYY" },
  { key: "status", header: "Status", required: false, hint: "Active (default), Inactive or Left" },
  { key: "consentGiven", header: "Consent given", required: true, hint: "Yes or No" },
  { key: "consentDate", header: "Consent date", required: false, hint: "DD/MM/YYYY; needed if consent is Yes" },
  { key: "notes", header: "Notes", required: false, hint: "Optional" },
] as const
export type ImportKey = (typeof IMPORT_COLUMNS)[number]["key"]
export type ImportRow = Partial<Record<ImportKey, string>>

export const IMPORT_MAX_ROWS = 2000

export interface ImportLookups {
  subCounties: Map<string, string>
  sites: Map<string, string>
  materials: Map<string, string>
  existingNationalIds: Set<string>
}

export interface ImportResult {
  row: number
  name: string
  errors: string[]
  input: MemberInput | null
}

const key = (v: string) => v.trim().toLowerCase().replace(/\s+/g, " ")

function pickEnum<T extends string>(raw: string | undefined, values: readonly T[], labels: Record<string, string> = {}): string {
  const k = key(raw ?? "")
  if (!k) return ""
  for (const v of values) {
    if (k === v.toLowerCase() || k === key(labels[v] ?? "") || k === v.replace(/_/g, " ")) return v
  }
  if (k === "f") return "female"
  if (k === "m") return "male"
  return `?${raw}`
}

/** DD/MM/YYYY, D/M/YYYY or YYYY-MM-DD → YYYY-MM-DD (or the raw text, which then fails validation). */
export function importDate(raw: string | undefined): string {
  const v = (raw ?? "").trim()
  if (isDateString(v)) return v
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v)
  if (!m) return v
  const iso = `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`
  return isDateString(iso) ? iso : v
}

const yesNo = (raw: string | undefined) => {
  const k = key(raw ?? "")
  return ["yes", "y", "true", "1", "ndiyo"].includes(k) ? "yes" : ["no", "n", "false", "0", "hapana"].includes(k) ? "no" : ""
}

/**
 * Check every row of an import before anything is saved (MEM-02). Rows are numbered
 * as in the spreadsheet (header = row 1). Blank rows are skipped. Duplicate national
 * IDs (in the register or earlier in the file) are row errors.
 */
export function validateImportRows(rows: ImportRow[], lookups: ImportLookups, now: () => Date = () => new Date()): ImportResult[] {
  const schema = memberSchema(now)
  const seenIds = new Map<string, number>()
  const results: ImportResult[] = []
  rows.forEach((r, i) => {
    if (Object.values(r).every((v) => !v?.trim())) return
    const rowNo = i + 2
    const errors: string[] = []
    const subCountyId = lookups.subCounties.get(key(r.subCounty ?? "")) ?? ""
    if (r.subCounty?.trim() && !subCountyId) errors.push(`Sub-county "${r.subCounty.trim()}" is not in the list.`)
    const mainSiteId = lookups.sites.get(key(r.mainSite ?? "")) ?? ""
    if (r.mainSite?.trim() && !mainSiteId) errors.push(`Main site "${r.mainSite.trim()}" is not in the list.`)
    const codes = (r.materials ?? "").split(/[,;/]+/).map((c) => c.trim().toUpperCase()).filter(Boolean)
    const unknown = codes.filter((c) => !lookups.materials.has(c))
    if (unknown.length) errors.push(`Unknown material code${unknown.length > 1 ? "s" : ""}: ${unknown.join(", ")}.`)

    const parsed = schema.safeParse({
      fullName: r.fullName ?? "",
      nationalId: r.nationalId ?? "",
      phone: r.phone ?? "",
      sex: pickEnum(r.sex, SEXES, SEX_LABELS),
      ageBand: (r.ageBand ?? "").replace(/\s+/g, "").replace(/–/g, "-"),
      disability: pickEnum(r.disability, DISABILITIES, { ...DISABILITY_LABELS, none: "No difficulty", some: "Some difficulty" }),
      subCountyId,
      mainSiteId,
      materialIds: codes.filter((c) => lookups.materials.has(c)).map((c) => lookups.materials.get(c)!),
      dateJoined: importDate(r.dateJoined),
      status: pickEnum(r.status || "active", MEMBER_STATUSES, MEMBER_STATUS_LABELS),
      consentGiven: yesNo(r.consentGiven),
      consentDate: importDate(r.consentDate),
      notes: r.notes ?? "",
    })
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "")
        // Lookup failures were already explained above in plain words.
        if ((field === "subCountyId" && r.subCounty?.trim()) || (field === "mainSiteId" && r.mainSite?.trim())) continue
        const col = IMPORT_COLUMNS.find((c) => c.key === field || `${c.key}Id` === field || (c.key === "mainSite" && field === "mainSiteId"))
        errors.push(col ? `${col.header}: ${issue.message}` : issue.message)
      }
    }
    const nid = parsed.success ? parsed.data.nationalId : null
    if (nid) {
      if (lookups.existingNationalIds.has(nid)) errors.push(`National ID ${nid} is already in the register.`)
      else if (seenIds.has(nid)) errors.push(`National ID ${nid} is also on row ${seenIds.get(nid)}.`)
      else seenIds.set(nid, rowNo)
    }
    results.push({ row: rowNo, name: (r.fullName ?? "").trim() || "(no name)", errors, input: errors.length === 0 && parsed.success ? parsed.data : null })
  })
  return results
}
