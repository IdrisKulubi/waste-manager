/**
 * Exact arithmetic for Postgres numeric(12,2) values: weights in kg and amounts in KES
 * (requirements §13.0). Drizzle returns these columns as strings; never turn them into
 * JS numbers to add or multiply them (0.1 + 0.2 !== 0.3).
 *
 * Values are held internally as BigInt hundredths (1 = 0.01 kg or 0.01 KES).
 * Inputs and outputs are canonical strings with exactly two decimals: "1250.50".
 *
 * Totals across many rows should normally be done in SQL (`sum(weight_kg)`), which
 * is also exact; use these helpers for form maths, line totals and tests.
 */

/** Value as a string ("12.5", "1250.00") or a number already known to be exact. */
export type DecimalInput = string | number | bigint

/** numeric(12,2): at most 10 digits before the decimal point. */
const MAX_HUNDREDTHS = 10n ** 12n - 1n

const DECIMAL_RE = /^([+-])?(\d+)(?:\.(\d{1,2}))?$/

export class DecimalError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "DecimalError"
  }
}

/** Parse to BigInt hundredths. Rejects more than 2 decimals, blanks and non-numbers. */
export function toHundredths(value: DecimalInput): bigint {
  if (typeof value === "bigint") return value
  const text = typeof value === "number" ? numberToText(value) : value.trim().replace(/,/g, "")
  const m = DECIMAL_RE.exec(text)
  if (!m) throw new DecimalError(`"${value}" is not a number with at most 2 decimals`)
  const [, sign, whole, frac = ""] = m
  const hundredths = BigInt(whole) * 100n + BigInt(frac.padEnd(2, "0"))
  const result = sign === "-" ? -hundredths : hundredths
  if (result > MAX_HUNDREDTHS || result < -MAX_HUNDREDTHS) {
    throw new DecimalError(`"${value}" is too large for numeric(12,2)`)
  }
  return result
}

function numberToText(n: number): string {
  if (!Number.isFinite(n)) throw new DecimalError(`${n} is not a finite number`)
  // toFixed(2) would silently round 1.005; require the number to already be exact.
  const text = String(n)
  if (/e/i.test(text)) throw new DecimalError(`${n} is out of range`)
  return text
}

/** BigInt hundredths → canonical string "1250.50". */
export function fromHundredths(h: bigint): string {
  const negative = h < 0n
  const abs = negative ? -h : h
  const whole = abs / 100n
  const frac = (abs % 100n).toString().padStart(2, "0")
  return `${negative ? "-" : ""}${whole}.${frac}`
}

/** Normalise any valid input to the canonical string: "12.5" → "12.50". */
export function toDecimal(value: DecimalInput): string {
  return fromHundredths(toHundredths(value))
}

/** True if the input is a valid numeric(12,2) value. */
export function isDecimal(value: unknown): boolean {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "bigint") return false
  try {
    toHundredths(value)
    return true
  } catch {
    return false
  }
}

export function addDecimal(...values: DecimalInput[]): string {
  return fromHundredths(values.reduce<bigint>((acc, v) => acc + toHundredths(v), 0n))
}

/** Sum of a list (e.g. line weights). Null/undefined entries are skipped. */
export function sumDecimal(values: ReadonlyArray<DecimalInput | null | undefined>): string {
  return addDecimal(...values.filter((v): v is DecimalInput => v !== null && v !== undefined))
}

export function subtractDecimal(a: DecimalInput, b: DecimalInput): string {
  return fromHundredths(toHundredths(a) - toHundredths(b))
}

/** Round a value in ten-thousandths to hundredths, half away from zero. */
function roundScale4To2(v: bigint): bigint {
  const negative = v < 0n
  const abs = negative ? -v : v
  const rounded = (abs + 50n) / 100n
  return negative ? -rounded : rounded
}

/**
 * Multiply two 2-decimal values and round to 2 decimals (half away from zero).
 * Example: line amount = kg × price per kg: multiplyDecimal("12.35", "18.50") → "228.48".
 */
export function multiplyDecimal(a: DecimalInput, b: DecimalInput): string {
  return fromHundredths(roundScale4To2(toHundredths(a) * toHundredths(b)))
}

/** -1, 0 or 1. */
export function compareDecimal(a: DecimalInput, b: DecimalInput): -1 | 0 | 1 {
  const x = toHundredths(a)
  const y = toHundredths(b)
  return x < y ? -1 : x > y ? 1 : 0
}

export function isZeroDecimal(value: DecimalInput): boolean {
  return toHundredths(value) === 0n
}

/**
 * part ÷ whole as a JS number for percentages and indicators (display only).
 * Returns null when whole is 0, so the UI shows "–" instead of NaN.
 */
export function ratio(part: DecimalInput, whole: DecimalInput): number | null {
  const w = toHundredths(whole)
  if (w === 0n) return null
  return Number(toHundredths(part)) / Number(w)
}
