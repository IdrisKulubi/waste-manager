import { describe, expect, it } from "vitest"
import {
  addDecimal,
  compareDecimal,
  isDecimal,
  multiplyDecimal,
  ratio,
  subtractDecimal,
  sumDecimal,
  toDecimal,
} from "@/lib/decimal"

describe("numeric(12,2) helpers", () => {
  it("adds exactly where floats do not", () => {
    expect(0.1 + 0.2).not.toBe(0.3)
    expect(addDecimal("0.10", "0.20")).toBe("0.30")
    expect(sumDecimal(["12.35", "0.65", null, "1000"])).toBe("1013.00")
  })

  it("normalises and validates input", () => {
    expect(toDecimal("12.5")).toBe("12.50")
    expect(toDecimal(" 1,250 ")).toBe("1250.00")
    expect(toDecimal("-3.1")).toBe("-3.10")
    expect(isDecimal("12.345")).toBe(false)
    expect(isDecimal("abc")).toBe(false)
    expect(isDecimal("")).toBe(false)
    expect(isDecimal("9999999999.99")).toBe(true)
    expect(isDecimal("10000000000.00")).toBe(false)
  })

  it("subtracts and compares", () => {
    expect(subtractDecimal("100.00", "0.01")).toBe("99.99")
    expect(subtractDecimal("1", "2.5")).toBe("-1.50")
    expect(compareDecimal("2.50", "2.5")).toBe(0)
    expect(compareDecimal("2.49", "2.5")).toBe(-1)
  })

  it("multiplies with half-away-from-zero rounding", () => {
    expect(multiplyDecimal("12.35", "18.50")).toBe("228.48") // 228.475
    expect(multiplyDecimal("1.00", "0.01")).toBe("0.01")
    expect(multiplyDecimal("-12.35", "18.50")).toBe("-228.48")
  })

  it("gives ratios for display, null on divide-by-zero", () => {
    expect(ratio("38.40", "100")).toBeCloseTo(0.384)
    expect(ratio("1", "0")).toBeNull()
  })
})
