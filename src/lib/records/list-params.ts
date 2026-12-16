/**
 * List filters live in the URL (P3): ?from=2026-12-01&to=2026-12-16&site=…&page=2.
 * The list page and the export route parse the same params, so an export always
 * has exactly the rows of the filtered list (RPT-02). Pure module.
 */
import { isDateString, type DateString } from "@/lib/time"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type RawParams = Record<string, string | string[] | undefined> | URLSearchParams

export const PAGE_SIZE = 50

export interface BaseListParams {
  from: DateString | null
  to: DateString | null
  siteId: string | null
  page: number
  /** Admins only: show deleted records too (to restore them). */
  deleted: boolean
}

export function readParam(params: RawParams, key: string): string {
  const v = params instanceof URLSearchParams ? params.get(key) : params[key]
  return ((Array.isArray(v) ? v[0] : v) ?? "").trim()
}

export const readDate = (params: RawParams, key: string): DateString | null => {
  const v = readParam(params, key)
  return isDateString(v) ? v : null
}

export const readId = (params: RawParams, key: string): string | null => {
  const v = readParam(params, key)
  return UUID_RE.test(v) ? v : null
}

export function readEnum<T extends string>(params: RawParams, key: string, allowed: readonly T[]): T | null {
  const v = readParam(params, key)
  return (allowed as readonly string[]).includes(v) ? (v as T) : null
}

export function parseBaseParams(params: RawParams): BaseListParams {
  let from = readDate(params, "from")
  let to = readDate(params, "to")
  if (from && to && from > to) [from, to] = [to, from]
  const page = Math.max(1, Math.min(10_000, Number.parseInt(readParam(params, "page"), 10) || 1))
  return { from, to, siteId: readId(params, "site"), page, deleted: readParam(params, "deleted") === "1" }
}

/** Build a query string from filters, dropping blanks (for links and the export URL). */
export function toQueryString(values: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(values)) {
    if (v === null || v === undefined || v === "" || v === false) continue
    sp.set(k, v === true ? "1" : String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ""
}
