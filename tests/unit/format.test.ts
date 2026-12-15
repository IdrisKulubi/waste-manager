import { describe, expect, it } from "vitest"
import { formatDate, formatDateTime, formatKes, formatKg, formatPct, formatTonnes } from "@/lib/format"

describe("display formatting", () => {
  it("formats weights and money", () => {
    expect(formatKg("4250.00")).toBe("4,250 kg")
    expect(formatKg(12.5)).toBe("12.5 kg")
    expect(formatTonnes("12345")).toBe("12.35 t")
    expect(formatKes("1250")).toBe("KES 1,250.00")
    expect(formatKes("184499.6", { whole: true })).toBe("KES 184,500")
    expect(formatKg(null)).toBe("–")
  })

  it("formats percentages, showing a dash for 0 ÷ 0", () => {
    expect(formatPct(0.384)).toBe("38.4%")
    expect(formatPct(0 / 0)).toBe("–")
  })

  it("formats dates in Nairobi time", () => {
    expect(formatDate("2027-01-12")).toBe("12/01/2027")
    expect(formatDateTime(new Date("2027-01-12T11:05:00Z"))).toBe("12/01/2027 14:05")
  })
})
