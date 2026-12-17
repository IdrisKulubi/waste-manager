/**
 * P8 demo data for workshop 1: about two months of realistic records for the Voi MRF,
 * the two dumpsites and the cooperative. Pure and deterministic (fixed random seed),
 * so the same end date always gives the same data and the rules can be unit-tested.
 *
 * Everything is clearly labelled DEMO: names start with "DEMO", vehicle registrations
 * with "DEMO", and every record's notes are DEMO_TAG.
 *
 * Weights and money are kept as whole hundredths (integers) and formatted at the end,
 * so totals are exact.
 */
import { addDays, type DateString } from "../../src/lib/time"

export const DEMO_TAG = "DEMO data (workshop 1)"
export const DEMO_DAYS = 61

/* ------------------------------------------------------------------ */
/* Reference data                                                      */
/* ------------------------------------------------------------------ */

export const DEMO_SUB_COUNTIES = ["Voi", "Mwatate", "Wundanyi", "Taveta"] as const
export type SubCountyName = (typeof DEMO_SUB_COUNTIES)[number]

/** Seeded sites (db/seed.ts). Sub-county is filled in only where it is still empty. */
export const DEMO_SITES = [
  { name: "MRF", type: "mrf", subCounty: "Voi" },
  { name: "Riata dumpsite", type: "dumpsite", subCounty: "Voi" },
  { name: "Chakaleri dumpsite", type: "dumpsite", subCounty: "Mwatate" },
] as const
export type SiteName = (typeof DEMO_SITES)[number]["name"]

/** Material codes from the seed list (requirements §6.1). */
export type MaterialCode = "ORG" | "PAP" | "PET" | "HDPE" | "LDPE" | "PP" | "GLS" | "FER" | "ALU" | "TXT" | "EWS"

export const DEMO_VEHICLES = [
  { registration: "DEMO01", type: "truck", owner: "county", capacityKg: "7000.00" },
  { registration: "DEMO02", type: "truck", owner: "county", capacityKg: "7000.00" },
  { registration: "DEMO03", type: "tractor", owner: "county", capacityKg: "3000.00" },
] as const

export const DEMO_BUYERS = [
  { key: "plastics", name: "DEMO Coast Plastics Recyclers", type: "recycler", materials: ["PET", "HDPE", "PP", "LDPE"] },
  { key: "scrap", name: "DEMO Voi Scrap Dealers", type: "aggregator", materials: ["FER", "ALU", "EWS"] },
  { key: "paper", name: "DEMO Mombasa Paper Mills", type: "recycler", materials: ["PAP", "TXT"] },
  { key: "compost", name: "DEMO Taveta Compost Group", type: "composter", materials: ["ORG"] },
  { key: "glass", name: "DEMO Glass Collectors", type: "aggregator", materials: ["GLS"] },
] as const satisfies ReadonlyArray<{ key: string; name: string; type: string; materials: readonly MaterialCode[] }>
export type BuyerKey = (typeof DEMO_BUYERS)[number]["key"]

/** Demo sign-in accounts, one per role. The admin account already exists (db:seed). */
export const DEMO_ACCOUNTS = [
  { username: "demo.county", fullName: "DEMO County officer", role: "county_officer", site: null },
  { username: "demo.supervisor", fullName: "DEMO MRF supervisor", role: "mrf_supervisor", site: "MRF" },
  { username: "demo.clerk", fullName: "DEMO Data clerk", role: "data_clerk", site: "MRF" },
  { username: "demo.coop", fullName: "DEMO Cooperative admin", role: "coop_admin", site: null },
  { username: "demo.viewer", fullName: "DEMO Viewer (partner)", role: "viewer", site: null },
] as const
export type DemoUsername = (typeof DEMO_ACCOUNTS)[number]["username"]

/** Recovered composition at the MRF (share of recovered weight, in %). */
const SORT_MIX: ReadonlyArray<[MaterialCode, number]> = [
  ["ORG", 52], ["PAP", 11], ["PET", 9], ["LDPE", 6], ["HDPE", 5], ["PP", 4], ["GLS", 5], ["FER", 4], ["TXT", 2], ["ALU", 1], ["EWS", 1],
]

/** Sale prices, KES per kg. */
const SALE_PRICE: Record<MaterialCode, number> = {
  ORG: 2, PAP: 7, PET: 22, HDPE: 28, LDPE: 10, PP: 18, GLS: 3, FER: 14, ALU: 110, TXT: 5, EWS: 40,
}

/** What the cooperative pays members, KES per kg. */
const MEMBER_RATE: Partial<Record<MaterialCode, number>> = { PET: 12, HDPE: 15, LDPE: 5, PAP: 4, FER: 8, ALU: 80 }
const MEMBER_MATERIALS = Object.keys(MEMBER_RATE) as MaterialCode[]

const FIRST_NAMES_F = ["Amina", "Wanjiru", "Mwanaisha", "Grace", "Esther", "Faith", "Zawadi", "Mercy", "Rehema", "Joyce", "Halima", "Lucy", "Neema", "Sarah"]
const FIRST_NAMES_M = ["Mwangi", "Juma", "Peter", "Hassan", "Daniel", "Kombo", "Joseph", "Omari", "Simon", "Bakari"]
const SURNAMES = ["Mwakio", "Mghanga", "Mwandawiro", "Wakesho", "Kilele", "Mwangeka", "Mlamba", "Mwaluma", "Mcharo", "Wanjala", "Mwakulomba", "Mwasi"]
const DRIVERS = ["DEMO driver Mwakio", "DEMO driver Kombo", "DEMO driver Mcharo"]

/* ------------------------------------------------------------------ */
/* Plan types                                                          */
/* ------------------------------------------------------------------ */

export type Method = "weighed" | "estimated"

export type DemoPlan = {
  from: DateString
  to: DateString
  members: { key: string; fullName: string; nationalId: string; sex: "female" | "male" | "prefer_not_to_say"; ageBand: "18-24" | "25-34" | "35-54" | "55+"; disability: "none" | "some" | "a_lot" | "cannot"; subCounty: SubCountyName; dateJoined: DateString; status: "active" | "inactive" | "left" }[]
  trips: { key: string; date: DateString; time: string; vehicle: string; driver: string; origin: SubCountyName; to: SiteName; kg: string; method: Method }[]
  intakes: { date: DateString; time: string; route: "A" | "B"; trip: string | null; from: SiteName | null; kg: string; method: Method }[]
  sorting: { date: DateString; residualKg: string; residualMethod: Method; lines: { material: MaterialCode; kg: string; method: Method }[] }[]
  sales: { date: DateString; buyer: BuyerKey; paid: boolean; method: "cash" | "mpesa" | "bank" | null; lines: { material: MaterialCode; kg: string; price: string }[] }[]
  disposals: { date: DateString; to: SiteName; source: "mrf_residual" | "direct_truck"; trip: string | null; site: SiteName; kg: string; method: Method }[]
  deliveries: { date: DateString; member: string; material: MaterialCode; kg: string; rate: string; method: Method }[]
  payments: { date: DateString; member: string; kes: string; method: "cash" | "mpesa"; reference: string | null; periodStart: DateString; periodEnd: DateString }[]
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** Small seeded generator (mulberry32): the same seed gives the same data. */
function rng(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1))
  const chance = (p: number) => next() < p
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)]
  const weighted = <T,>(xs: ReadonlyArray<readonly [T, number]>) => {
    const total = xs.reduce((s, [, w]) => s + w, 0)
    let r = next() * total
    for (const [x, w] of xs) if ((r -= w) < 0) return x
    return xs[xs.length - 1][0]
  }
  return { next, int, chance, pick, weighted }
}

/** Whole hundredths → "1234.56". */
export const fmt = (h: number) => (h / 100).toFixed(2)
const kg = (whole: number) => whole * 100

/** Day of week for a YYYY-MM-DD date: 0 = Sunday … 6 = Saturday. */
export function weekday(date: DateString): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

const time = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`

/* ------------------------------------------------------------------ */
/* The plan                                                            */
/* ------------------------------------------------------------------ */

/**
 * Builds the demo records for the DEMO_DAYS days ending on `end` (inclusive).
 * Work happens Monday to Saturday; nothing is recorded on Sundays.
 */
export function buildDemoPlan(end: DateString, seed = 20270111): DemoPlan {
  const r = rng(seed)
  const from = addDays(end, -(DEMO_DAYS - 1))
  const days: DateString[] = []
  for (let d = from; d <= end; d = addDays(d, 1)) days.push(d)
  const workDays = days.filter((d) => weekday(d) !== 0)

  const plan: DemoPlan = { from, to: end, members: [], trips: [], intakes: [], sorting: [], sales: [], disposals: [], deliveries: [], payments: [] }

  /* members: 24, mostly women, joined before the demo period */
  for (let i = 1; i <= 24; i++) {
    const sex = i % 5 === 0 ? "male" : i === 7 ? "prefer_not_to_say" : i % 3 === 0 ? "male" : "female"
    const first = sex === "male" ? r.pick(FIRST_NAMES_M) : r.pick(FIRST_NAMES_F)
    plan.members.push({
      key: `m${i}`,
      fullName: `DEMO ${first} ${r.pick(SURNAMES)}`,
      nationalId: `DEMO${String(i).padStart(4, "0")}`,
      sex,
      ageBand: r.weighted([["18-24", 3], ["25-34", 6], ["35-54", 8], ["55+", 3]] as const),
      disability: i % 8 === 0 ? "some" : i === 13 ? "a_lot" : "none",
      subCounty: i % 6 === 0 ? "Mwatate" : "Voi",
      dateJoined: addDays(from, -r.int(30, 300)),
      status: i === 23 ? "inactive" : i === 24 ? "left" : "active",
    })
  }
  const activeMembers = plan.members.filter((m) => m.status === "active")

  /* stock of recovered material at the MRF, for sales (hundredths of kg) */
  const stock = new Map<MaterialCode, number>()
  let weekResidual = 0
  let weekResidualEstimated = false

  for (const date of workDays) {
    /* truck trips */
    const tripsToday = r.int(3, 5)
    let mrfIntakeToday = 0
    for (let n = 0; n < tripsToday; n++) {
      const v = r.pick(DEMO_VEHICLES)
      const to = r.weighted([["MRF", 35], ["Riata dumpsite", 50], ["Chakaleri dumpsite", 15]] as const) as SiteName
      const origin =
        to === "Chakaleri dumpsite"
          ? r.weighted([["Mwatate", 70], ["Wundanyi", 30]] as const)
          : r.weighted([["Voi", 60], ["Mwatate", 15], ["Wundanyi", 15], ["Taveta", 10]] as const)
      const load = v.type === "tractor" ? kg(r.int(8, 25) * 100) : kg(r.int(25, 65) * 100)
      const method: Method = to === "MRF" ? (r.chance(0.9) ? "weighed" : "estimated") : r.chance(0.8) ? "estimated" : "weighed"
      const key = `t${plan.trips.length + 1}`
      const t = time(7 + n * 2 + r.int(0, 1), r.pick([0, 15, 30, 45]))
      plan.trips.push({ key, date, time: t, vehicle: v.registration, driver: DRIVERS[DEMO_VEHICLES.indexOf(v)], origin, to, kg: fmt(load), method })

      if (to === "MRF") {
        plan.intakes.push({ date, time: t, route: "A", trip: key, from: null, kg: fmt(load), method })
        mrfIntakeToday += load
      } else {
        plan.disposals.push({ date, to, source: "direct_truck", trip: key, site: to, kg: fmt(load), method })
      }
    }

    /* route B: material reclaimed by pickers at Chakaleri, Tuesdays and Fridays */
    if (weekday(date) === 2 || weekday(date) === 5) {
      const load = kg(r.int(15, 50) * 10)
      plan.intakes.push({ date, time: time(14, 30), route: "B", trip: null, from: "Chakaleri dumpsite", kg: fmt(load), method: r.chance(0.5) ? "weighed" : "estimated" })
      mrfIntakeToday += load
    }

    /* sorting: one batch a day when anything came in; about 55–65% recovered, 12–20% residual (never more than came in) */
    if (mrfIntakeToday > 0) {
      const recovered = Math.floor((mrfIntakeToday * r.int(55, 65)) / 100)
      const residual = Math.floor((mrfIntakeToday * r.int(12, 20)) / 100 / 100) * 100
      const lines: DemoPlan["sorting"][number]["lines"] = []
      for (const [material, share] of SORT_MIX) {
        const jitter = r.int(85, 115)
        const w = Math.floor((recovered * share * jitter) / 100 / 100 / 50) * 50 // half-kg steps
        if (w <= 0) continue
        lines.push({ material, kg: fmt(w), method: r.chance(0.85) ? "weighed" : "estimated" })
        stock.set(material, (stock.get(material) ?? 0) + w)
      }
      const residualMethod: Method = r.chance(0.7) ? "weighed" : "estimated"
      plan.sorting.push({ date, residualKg: fmt(residual), residualMethod, lines })
      weekResidual += residual
      weekResidualEstimated ||= residualMethod === "estimated"
    }

    /* Thursday: sales from stock, one per buyer with enough material */
    if (weekday(date) === 4) {
      for (const b of DEMO_BUYERS) {
        const lines: DemoPlan["sales"][number]["lines"] = []
        for (const m of b.materials) {
          const have = stock.get(m) ?? 0
          const sell = Math.floor((have * r.int(70, 90)) / 100 / 100) * 100 // whole kg
          if (sell < kg(5)) continue
          const price = SALE_PRICE[m] * 100 + (r.chance(0.3) ? 50 : 0)
          lines.push({ material: m, kg: fmt(sell), price: fmt(price) })
          stock.set(m, have - sell)
        }
        if (lines.length === 0) continue
        const paid = r.chance(0.85)
        plan.sales.push({ date, buyer: b.key, paid, method: paid ? r.weighted([["mpesa", 5], ["bank", 3], ["cash", 2]] as const) : null, lines })
      }
    }

    /* Saturday: the week's MRF residual goes to Riata */
    if (weekday(date) === 6 && weekResidual > 0) {
      plan.disposals.push({ date, to: "Riata dumpsite", source: "mrf_residual", trip: null, site: "MRF", kg: fmt(weekResidual), method: weekResidualEstimated ? "estimated" : "weighed" })
      weekResidual = 0
      weekResidualEstimated = false
    }

    /* member deliveries: each active member comes about twice a week */
    for (const m of activeMembers) {
      if (!r.chance(0.4)) continue
      const count = r.chance(0.35) ? 2 : 1
      const materials = new Set<MaterialCode>()
      while (materials.size < count) materials.add(r.pick(MEMBER_MATERIALS))
      for (const material of materials) {
        const w = material === "ALU" ? r.int(1, 8) * 50 : r.int(4, 60) * 50 // half-kg steps
        const rate = (MEMBER_RATE[material] ?? 0) * 100
        plan.deliveries.push({ date, member: m.key, material, kg: fmt(w), rate: fmt(rate), method: r.chance(0.9) ? "weighed" : "estimated" })
      }
    }
  }

  /* payments: every Saturday, each member is paid for that week's deliveries (Mon–Sat) */
  for (const date of workDays.filter((d) => weekday(d) === 6)) {
    const periodStart = addDays(date, -5) < from ? from : addDays(date, -5)
    for (const m of activeMembers) {
      const owed = plan.deliveries
        .filter((d) => d.member === m.key && d.date >= periodStart && d.date <= date)
        .reduce((s, d) => s + (Math.round(Number(d.kg) * 100) * Math.round(Number(d.rate) * 100)) / 100, 0)
      if (owed <= 0) continue
      const mpesa = r.chance(0.7)
      plan.payments.push({
        date,
        member: m.key,
        kes: fmt(owed),
        method: mpesa ? "mpesa" : "cash",
        reference: mpesa ? `DEMO${r.int(100000, 999999)}` : null,
        periodStart,
        periodEnd: date,
      })
    }
  }

  return plan
}
