import { describe, expect, it } from "vitest"
import {
  addDays,
  isDateString,
  isFutureDate,
  monthRange,
  nairobiDayRange,
  quarterRange,
  todayNairobi,
  toNairobiDate,
} from "@/lib/time"

describe("Nairobi dates", () => {
  it("gives the Nairobi date, not the UTC date, just after midnight", () => {
    // 22:30 UTC on 11 Jan = 01:30 on 12 Jan in Nairobi
    expect(toNairobiDate(new Date("2027-01-11T22:30:00Z"))).toBe("2027-01-12")
    expect(todayNairobi(new Date("2027-01-11T20:59:59Z"))).toBe("2027-01-11")
    expect(todayNairobi(new Date("2027-01-11T21:00:00Z"))).toBe("2027-01-12")
  })

  it("builds a UTC range covering one Nairobi day", () => {
    const { start, end } = nairobiDayRange("2027-01-12")
    expect(start.toISOString()).toBe("2027-01-11T21:00:00.000Z")
    expect(end.toISOString()).toBe("2027-01-12T21:00:00.000Z")
  })

  it("rejects future dates using Nairobi time", () => {
    const now = new Date("2027-01-11T22:00:00Z") // 01:00 on the 12th in Nairobi
    expect(isFutureDate("2027-01-12", now)).toBe(false)
    expect(isFutureDate("2027-01-13", now)).toBe(true)
  })

  it("does calendar arithmetic and validation", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01")
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29")
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31")
    expect(isDateString("2027-02-30")).toBe(false)
    expect(isDateString("2027-2-3")).toBe(false)
    expect(isDateString("2027-12-31")).toBe(true)
  })

  it("gives month and quarter ranges", () => {
    expect(monthRange(2027, 2)).toEqual({ from: "2027-02-01", to: "2027-02-28" })
    expect(monthRange(2028, 2)).toEqual({ from: "2028-02-01", to: "2028-02-29" })
    expect(quarterRange(2027, 1)).toEqual({ from: "2027-01-01", to: "2027-03-31" })
    expect(quarterRange(2026, 4)).toEqual({ from: "2026-10-01", to: "2026-12-31" })
  })
})
