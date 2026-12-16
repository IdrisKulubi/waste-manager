"use server"

import { eq, inArray } from "drizzle-orm"
import ExcelJS from "exceljs"
import { revalidatePath } from "next/cache"
import db from "@/db/drizzle"
import { materialCategory, member, memberMaterial, site, subCounty, type MemberRow } from "@/db/schema"
import { audit, auditDiff } from "@/lib/audit"
import { requireRole } from "@/lib/auth/session"
import {
  IMPORT_COLUMNS,
  IMPORT_MAX_ROWS,
  MEMBER_DATA_ROLES,
  MEMBER_FIELDS,
  memberSchema,
  validateImportRows,
  type ImportRow,
  type MemberInput,
} from "@/lib/members/definitions"
import { loadExistingNationalIds } from "@/lib/members/queries"
import { issuesToErrors } from "@/lib/records/lines"
import type { RecordFormState } from "@/lib/records/rules"
import { formValues } from "@/lib/users/validation"

/** Member register writes (MEM-01, MEM-02). Coop admin and system administrator only. */

const PATH = "/members"

async function checkRefs(input: MemberInput, previous: MemberRow | null, keepMaterials: string[]) {
  const errors: Record<string, string> = {}
  const [[sc], [st], mats] = await Promise.all([
    db.select({ active: subCounty.active }).from(subCounty).where(eq(subCounty.id, input.subCountyId)),
    db.select({ active: site.active }).from(site).where(eq(site.id, input.mainSiteId)),
    input.materialIds.length
      ? db.select({ id: materialCategory.id, active: materialCategory.active }).from(materialCategory).where(inArray(materialCategory.id, input.materialIds))
      : Promise.resolve([]),
  ])
  if (!sc || (!sc.active && previous?.subCountyId !== input.subCountyId)) errors.subCountyId = "Choose an active sub-county from the list."
  if (!st || (!st.active && previous?.mainSiteId !== input.mainSiteId)) errors.mainSiteId = "Choose an active site from the list."
  if (input.materialIds.some((id) => !mats.find((m) => m.id === id && (m.active || keepMaterials.includes(id))))) {
    errors.materialIds = "Choose active materials from the list."
  }
  return errors
}

const isNationalIdClash = (e: unknown) =>
  (e as { code?: string; constraint?: string }).code === "23505" &&
  String((e as { constraint?: string }).constraint ?? (e as { message?: string }).message).includes("member_national_id_uq")

export async function saveMember(id: string | null, _prev: RecordFormState | undefined, formData: FormData): Promise<RecordFormState> {
  const user = await requireRole(...MEMBER_DATA_ROLES)
  const values = formValues(formData, MEMBER_FIELDS)
  const materialIds = formData.getAll("materialIds").map(String)
  values.materialIds = JSON.stringify(materialIds)

  const [previous] = id ? await db.select().from(member).where(eq(member.id, id)).limit(1) : [null]
  if (id && !previous) return { ok: false, message: "This member doesn't exist.", values }
  const previousMaterials = previous
    ? (await db.select({ id: memberMaterial.materialId }).from(memberMaterial).where(eq(memberMaterial.memberId, previous.id))).map((r) => r.id)
    : []

  const parsed = memberSchema().safeParse({ ...values, materialIds })
  if (!parsed.success) return { ok: false, fieldErrors: issuesToErrors(parsed.error), values }
  const input = parsed.data
  const errors = await checkRefs(input, previous ?? null, previousMaterials)
  if (Object.keys(errors).length > 0) return { ok: false, fieldErrors: errors, values }

  const { materialIds: mats, ...data } = input
  const sorted = (a: string[]) => [...a].sort()
  if (previous) {
    const same =
      (Object.keys(data) as (keyof typeof data)[]).every((k) => String(data[k] ?? "") === String(previous[k] ?? "")) &&
      JSON.stringify(sorted(mats)) === JSON.stringify(sorted(previousMaterials))
    if (same) return { ok: true, message: "No changes to save.", id: previous.id }
  }

  try {
    const savedId = await db.transaction(async (tx) => {
      if (!previous) {
        const [row] = await tx.insert(member).values({ ...data, createdById: user.id }).returning()
        if (mats.length) await tx.insert(memberMaterial).values(mats.map((m) => ({ memberId: row!.id, materialId: m })))
        await audit(tx, { user, action: "create", model: "member", recordId: row!.id, before: null, after: { ...row, materialIds: sorted(mats) } })
        return row!.id
      }
      const [after] = await tx.update(member).set({ ...data, updatedAt: new Date(), updatedById: user.id }).where(eq(member.id, previous.id)).returning()
      await tx.delete(memberMaterial).where(eq(memberMaterial.memberId, previous.id))
      if (mats.length) await tx.insert(memberMaterial).values(mats.map((m) => ({ memberId: previous.id, materialId: m })))
      await audit(tx, {
        user,
        action: "update",
        model: "member",
        recordId: previous.id,
        changes: auditDiff({ ...previous, materialIds: sorted(previousMaterials) }, { ...after, materialIds: sorted(mats) }),
      })
      return previous.id
    })
    revalidatePath(PATH)
    return { ok: true, message: previous ? "Changes saved." : "Member added.", id: savedId }
  } catch (e) {
    if (isNationalIdClash(e)) return { ok: false, fieldErrors: { nationalId: "Another member already has this ID number." }, values }
    throw e
  }
}

/* ------------------------------------------------------------------ import */

function withoutMaterials(input: MemberInput) {
  const data: Partial<MemberInput> = { ...input }
  delete data.materialIds
  return data as Omit<MemberInput, "materialIds">
}

export interface ImportState {
  ok: boolean
  message?: string
  /** Step 1 result: every row with its errors (none saved yet). */
  results?: { row: number; name: string; errors: string[] }[]
  validCount?: number
  /** The parsed rows, sent back with "Import" so step 2 re-checks exactly what was previewed. */
  rowsJson?: string
  imported?: number
}

const MAX_BYTES = 900 * 1024

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return ""
  if (v instanceof Date) return v.toISOString().slice(0, 10) // Excel dates are stored as UTC midnight
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("")
    if ("text" in v) return String(v.text)
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue)
    return ""
  }
  return String(v)
}

async function readSheet(file: File): Promise<ImportRow[] | string> {
  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.load(await file.arrayBuffer())
  } catch {
    return "This isn't an Excel (.xlsx) file. Download the template and fill that in."
  }
  const ws = wb.getWorksheet("Members") ?? wb.worksheets[0]
  if (!ws) return "The file has no sheets."
  const header = (ws.getRow(1).values as ExcelJS.CellValue[]).map((v) => cellText(v).trim().toLowerCase())
  const colOf = new Map(IMPORT_COLUMNS.map((c) => [c.key, header.indexOf(c.header.toLowerCase())]))
  const missing = IMPORT_COLUMNS.filter((c) => c.required && (colOf.get(c.key) ?? -1) < 1).map((c) => c.header)
  if (missing.length) return `The first row must have the template's column names. Missing: ${missing.join(", ")}.`
  const rows: ImportRow[] = []
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r)
    const out: ImportRow = {}
    for (const c of IMPORT_COLUMNS) {
      const idx = colOf.get(c.key) ?? -1
      if (idx > 0) out[c.key] = cellText(row.getCell(idx).value).trim()
    }
    rows.push(out)
  }
  while (rows.length && Object.values(rows.at(-1)!).every((v) => !v)) rows.pop()
  if (rows.length > IMPORT_MAX_ROWS) return `At most ${IMPORT_MAX_ROWS} members per file. Split the list into smaller files.`
  return rows
}

async function lookups(rows: ImportRow[]) {
  const [subCounties, sites, materials] = await Promise.all([
    db.select({ id: subCounty.id, name: subCounty.name }).from(subCounty).where(eq(subCounty.active, true)),
    db.select({ id: site.id, name: site.name }).from(site).where(eq(site.active, true)),
    db.select({ id: materialCategory.id, code: materialCategory.code }).from(materialCategory).where(eq(materialCategory.active, true)),
  ])
  const ids = rows.map((r) => (r.nationalId ?? "").replace(/\s+/g, "").toUpperCase()).filter(Boolean)
  return {
    subCounties: new Map(subCounties.map((s) => [s.name.trim().toLowerCase().replace(/\s+/g, " "), s.id])),
    sites: new Map(sites.map((s) => [s.name.trim().toLowerCase().replace(/\s+/g, " "), s.id])),
    materials: new Map(materials.map((m) => [m.code.toUpperCase(), m.id])),
    existingNationalIds: await loadExistingNationalIds(ids),
  }
}

/** Step 1 (MEM-02): read and check the file. Nothing is saved. */
export async function previewMemberImport(_prev: ImportState | undefined, formData: FormData): Promise<ImportState> {
  await requireRole(...MEMBER_DATA_ROLES)
  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose the filled-in template (.xlsx)." }
  if (file.size > MAX_BYTES) return { ok: false, message: "The file is too big (over 900 KB). Remove other sheets or split the list." }
  const rows = await readSheet(file)
  if (typeof rows === "string") return { ok: false, message: rows }
  const results = validateImportRows(rows, await lookups(rows))
  if (results.length === 0) return { ok: false, message: "The file has no member rows under the header." }
  const validCount = results.filter((r) => r.input).length
  return {
    ok: true,
    results: results.map(({ row, name, errors }) => ({ row, name, errors })),
    validCount,
    rowsJson: JSON.stringify(rows),
  }
}

/** Step 2: save the rows that passed. Everything is checked again; rows that now fail are skipped. */
export async function confirmMemberImport(_prev: ImportState | undefined, formData: FormData): Promise<ImportState> {
  const user = await requireRole(...MEMBER_DATA_ROLES)
  let rows: ImportRow[]
  try {
    rows = JSON.parse(String(formData.get("rowsJson") ?? "[]")) as ImportRow[]
    if (!Array.isArray(rows) || rows.length > IMPORT_MAX_ROWS) throw new Error("bad rows")
  } catch {
    return { ok: false, message: "Check the file again, then import." }
  }
  const results = validateImportRows(rows, await lookups(rows))
  const valid = results.filter((r): r is typeof r & { input: MemberInput } => r.input !== null)
  if (valid.length === 0) return { ok: false, message: "No rows can be imported. Fix the errors in the file and check it again." }

  try {
    await db.transaction(async (tx) => {
      // One insert keeps member numbers in the file's row order.
      const inserted = await tx
        .insert(member)
        .values(valid.map(({ input }) => ({ ...withoutMaterials(input), createdById: user.id })))
        .returning()
      const links = inserted.flatMap((m, i) => valid[i]!.input.materialIds.map((materialId) => ({ memberId: m.id, materialId })))
      if (links.length) await tx.insert(memberMaterial).values(links)
      for (const [i, m] of inserted.entries()) {
        await audit(tx, { user, action: "create", model: "member", recordId: m.id, before: null, after: { ...m, materialIds: valid[i]!.input.materialIds, source: "import", fileRow: valid[i]!.row } })
      }
    })
  } catch (e) {
    if (isNationalIdClash(e)) return { ok: false, message: "Someone added a member with one of these ID numbers meanwhile. Check the file again." }
    throw e
  }
  revalidatePath(PATH)
  const skipped = results.length - valid.length
  return {
    ok: true,
    imported: valid.length,
    message: `${valid.length} member${valid.length === 1 ? "" : "s"} imported.${skipped ? ` ${skipped} row${skipped === 1 ? "" : "s"} with errors ${skipped === 1 ? "was" : "were"} not imported.` : ""}`,
  }
}
