/**
 * Fixture dataset with known answers (P7, requirements §8: "a fixed test dataset
 * with known answers"). The month under test is October 2026. Each block also has
 * records that must NOT count: soft-deleted ones and ones dated in September.
 *
 * The hand calculation for every figure is in EXPECTED below and in README.md.
 * Records refer to reference data by natural key (site name, material code), so the
 * same fixture loads into an empty test database or a Neon test branch.
 */

export const FIXTURE_MONTH = { from: "2026-10-01", to: "2026-10-31" } as const
export const FIXTURE_TAG = "FIXTURE known-month"

export const SUB_COUNTIES = ["Voi", "Mwatate"] as const

export const SITES = [
  { name: "MRF", type: "mrf", subCounty: "Voi" },
  { name: "Riata dumpsite", type: "dumpsite", subCounty: "Voi" },
  { name: "Chakaleri dumpsite", type: "dumpsite", subCounty: "Mwatate" },
] as const

export const MATERIALS = [
  { code: "ORG", name: "Organic / food and garden", group: "organic", isRecyclable: false, isOrganic: true, sortOrder: 1 },
  { code: "PAP", name: "Paper and cardboard", group: "paper", isRecyclable: true, isOrganic: false, sortOrder: 2 },
  { code: "PET", name: "Plastic – PET bottles", group: "plastics", isRecyclable: true, isOrganic: false, sortOrder: 3 },
  { code: "ALU", name: "Metal – non-ferrous (aluminium, copper)", group: "metals", isRecyclable: true, isOrganic: false, sortOrder: 10 },
  { code: "RES", name: "Residual (non-recyclable)", group: "residual", isRecyclable: false, isOrganic: false, sortOrder: 15 },
] as const

export const VEHICLE = { registration: "FIX001", type: "truck", owner: "county" } as const
export const BUYERS = [
  { key: "recycler", name: "FIXTURE recycler", type: "recycler" },
  { key: "scrap", name: "FIXTURE scrap dealer", type: "aggregator" },
] as const

export const MEMBERS = [
  { key: "m1", fullName: "FIXTURE Member One", nationalId: "FIX0001", sex: "female", ageBand: "25-34", disability: "none" },
  { key: "m2", fullName: "FIXTURE Member Two", nationalId: "FIX0002", sex: "male", ageBand: "35-54", disability: "none" },
  { key: "m3", fullName: "FIXTURE Member Three", nationalId: "FIX0003", sex: "female", ageBand: "55+", disability: "some" },
  { key: "m4", fullName: "FIXTURE Member Four", nationalId: "FIX0004", sex: "male", ageBand: "18-24", disability: "none" },
] as const

type W = "weighed" | "estimated"
const DEL = { deleted: true } as const

export const TRUCK_TRIPS = [
  { key: "t1", date: "2026-10-03", to: "MRF", origin: "Voi", kg: "1000", method: "weighed" as W },
  { key: "t2", date: "2026-10-10", to: "Riata dumpsite", origin: "Mwatate", kg: "2000", method: "estimated" as W },
  { key: "t3", date: "2026-10-20", to: "MRF", origin: "Voi", kg: "500", method: "weighed" as W, ...DEL },
  { key: "t4", date: "2026-09-28", to: "MRF", origin: "Voi", kg: "800", method: "weighed" as W },
]

export const INTAKES = [
  { date: "2026-10-03", route: "A", trip: "t1", kg: "1000", method: "weighed" as W },
  { date: "2026-10-15", route: "B", from: "Riata dumpsite", kg: "400", method: "estimated" as W },
  { date: "2026-10-16", route: "B", from: "Riata dumpsite", kg: "300", method: "weighed" as W, ...DEL },
  { date: "2026-09-28", route: "A", trip: "t4", kg: "800", method: "weighed" as W },
]

export const SORTING = [
  {
    date: "2026-10-05",
    residual: { kg: "100", method: "weighed" as W },
    lines: [
      { material: "PET", kg: "120", method: "weighed" as W },
      { material: "PAP", kg: "200", method: "weighed" as W },
      { material: "ORG", kg: "300", method: "estimated" as W },
      // Residual material is sorted but not "recovered" (§8).
      { material: "RES", kg: "50", method: "weighed" as W },
    ],
  },
  {
    date: "2026-10-18",
    residual: { kg: "60", method: "estimated" as W },
    lines: [
      { material: "PET", kg: "80", method: "estimated" as W },
      { material: "ALU", kg: "30", method: "weighed" as W },
    ],
  },
  { date: "2026-10-19", residual: { kg: "10", method: "weighed" as W }, lines: [{ material: "PET", kg: "999", method: "weighed" as W }], ...DEL },
]

export const SALES = [
  { date: "2026-10-22", buyer: "recycler", lines: [{ material: "PET", kg: "150", price: "20" }, { material: "PAP", kg: "100", price: "8" }] },
  { date: "2026-10-25", buyer: "scrap", lines: [{ material: "ALU", kg: "25", price: "120" }] },
  { date: "2026-10-26", buyer: "recycler", lines: [{ material: "PET", kg: "50", price: "20" }], ...DEL },
  { date: "2026-09-15", buyer: "recycler", lines: [{ material: "PET", kg: "10", price: "20" }] },
]

export const DISPOSALS = [
  { date: "2026-10-07", site: "MRF", to: "Riata dumpsite", source: "mrf_residual", kg: "160", method: "weighed" as W },
  { date: "2026-10-10", site: "Riata dumpsite", to: "Riata dumpsite", source: "direct_truck", trip: "t2", kg: "2000", method: "estimated" as W },
  { date: "2026-10-12", site: "MRF", to: "Chakaleri dumpsite", source: "mrf_residual", kg: "90", method: "weighed" as W, ...DEL },
  { date: "2026-10-28", site: "Chakaleri dumpsite", to: "Chakaleri dumpsite", source: "other", kg: "40", method: "estimated" as W },
]

export const DELIVERIES = [
  { date: "2026-10-04", member: "m1", material: "PET", kg: "10", method: "weighed" as W, rate: "15" },
  { date: "2026-10-04", member: "m1", material: "PAP", kg: "20", method: "estimated" as W },
  { date: "2026-10-11", member: "m2", material: "PET", kg: "5", method: "weighed" as W, rate: "15" },
  { date: "2026-10-12", member: "m3", material: "ALU", kg: "4", method: "weighed" as W, rate: "100" },
  { date: "2026-10-13", member: "m4", material: "PET", kg: "7", method: "weighed" as W, ...DEL },
  { date: "2026-09-20", member: "m4", material: "PET", kg: "6", method: "weighed" as W },
]

export const PAYMENTS = [
  { date: "2026-10-30", member: "m1", kes: "500", method: "mpesa" },
  { date: "2026-10-31", member: "m2", kes: "75", method: "cash" },
  { date: "2026-10-15", member: "m3", kes: "100", method: "cash", ...DEL },
  { date: "2026-09-30", member: "m4", kes: "50", method: "cash" },
]

/**
 * Hand-calculated answers for October 2026, no filters (see README.md for the working).
 * Ratios are exact fractions; the dashboard shows them to 1 decimal place.
 */
export const EXPECTED = {
  receivedKg: "1400.00", // 1000 + 400 (300 deleted, 800 is September)
  receivedEstimatedKg: "400.00",
  recoveredKg: "730.00", // 120 + 200 + 300 + 80 + 30 (RES 50 is not recovered; 999 deleted)
  recoveredEstimatedKg: "380.00", // 300 + 80
  residualKg: "160.00", // 100 + 60
  residualEstimatedKg: "60.00",
  soldKg: "275.00", // 150 + 100 + 25
  revenueKes: "6800.00", // 3000 + 800 + 3000
  disposedKg: "2200.00", // 160 + 2000 + 40 (90 deleted)
  disposedEstimatedKg: "2040.00",
  truckKg: "3000.00", // 1000 + 2000 (500 deleted, 800 September)
  truckEstimatedKg: "2000.00",
  truckTrips: 2,
  recoveryRate: 730 / 1400, // 52.1%
  diversionRate: 730 / (730 + 2200), // 24.9%
  estimatedShare: (400 + 380 + 2040) / (1400 + 730 + 2200), // 65.1%
  averagePrice: 6800 / 275, // KES 24.73/kg
  averagePriceByMaterial: { PET: 20, PAP: 8, ALU: 120 },
  activeMembers: 3, // m1, m2, m3 (m4's October delivery is deleted)
  deliveredKg: "39.00", // 10 + 20 + 5 + 4
  deliveredEstimatedKg: "20.00",
  kgPerMember: 13,
  paymentsKes: "575.00", // 500 + 75
  payments: 2,
  membersBySex: { female: 2, male: 1 },
  membersByAgeBand: { "25-34": 1, "35-54": 1, "55+": 1 },
  membersByDisability: { none: 2, some: 1 },
  recoveredByMaterial: { ORG: "300.00", PAP: "200.00", PET: "200.00", ALU: "30.00" },
  truckByOrigin: { Voi: "1000.00", Mwatate: "2000.00" },
  topBuyers: [
    { name: "FIXTURE recycler", revenueKes: "3800.00" },
    { name: "FIXTURE scrap dealer", revenueKes: "3000.00" },
  ],
  /** Site "Riata dumpsite": only disposal (both ends) and trucks change. */
  riata: { receivedKg: "0.00", recoveredKg: "0.00", soldKg: "0.00", disposedKg: "2160.00", truckKg: "2000.00" },
  /** Material PET: recovered, sold and member deliveries only; mixed rates not shown. */
  pet: { recoveredKg: "200.00", recoveredEstimatedKg: "80.00", soldKg: "150.00", revenueKes: "3000.00", deliveredKg: "15.00", activeMembers: 2, receivedKg: "1400.00" },
  /** Sub-county Mwatate: Chakaleri disposal and the Mwatate truck. */
  mwatate: { receivedKg: "0.00", disposedKg: "40.00", truckKg: "2000.00" },
  /** 12-month trend ending October 2026. */
  trend: { "2026-09": { received: "800.00", recovered: "0.00", disposed: "0.00" }, "2026-10": { received: "1400.00", recovered: "730.00", disposed: "2200.00" } },
  revenueTrend: { "2026-09": "200.00", "2026-10": "6800.00" },
} as const
