/**
 * `npm run db:seed` — loads the starting data into a migrated database.
 * Safe to run more than once: every step checks before it inserts.
 *
 *   P1  first system administrator from SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD
 *   P2  sub-counties, sites and the 14 material categories (requirements §6.1), plus
 *       SAMPLE wards, vehicles and buyers so the forms can be tried (rename or deactivate them)
 */
import { cwd } from "node:process"
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(cwd())

async function seedAdmin() {
  const { default: db } = await import("./drizzle")
  const { appUser, auditLog } = await import("./schema")
  const { eq, sql } = await import("drizzle-orm")
  const bcrypt = (await import("bcryptjs")).default
  const { BCRYPT_COST, USERNAME_RE, normalizeUsername, passwordProblems } = await import(
    "../src/lib/auth/credentials"
  )

  const username = normalizeUsername(process.env.SEED_ADMIN_USERNAME ?? "")
  const password = process.env.SEED_ADMIN_PASSWORD ?? ""
  const fullName = (process.env.SEED_ADMIN_FULL_NAME ?? "System Administrator").trim()

  const [{ admins }] = await db
    .select({ admins: sql<number>`count(*)::int` })
    .from(appUser)
    .where(eq(appUser.role, "sys_admin"))
  if (admins > 0) {
    console.log(`Seed: a system administrator already exists (${admins}); nothing to do.`)
    return
  }

  if (!USERNAME_RE.test(username)) {
    throw new Error("Set SEED_ADMIN_USERNAME in .env.local (3–32 chars: letters, numbers, . _ -).")
  }
  const problems = passwordProblems(password, { username })
  if (problems.length) throw new Error(`SEED_ADMIN_PASSWORD is not acceptable: ${problems.join(" ")}`)

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST)
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(appUser)
      .values({ username, fullName, passwordHash, role: "sys_admin", mustChangePassword: true })
      .returning({ id: appUser.id })
    await tx.insert(auditLog).values({
      userId: null,
      username: "seed",
      action: "create",
      model: "user",
      recordId: row.id,
      changes: { before: null, after: { username, fullName, role: "sys_admin", passwordHash: "[set]" } },
    })
  })
  console.log(`Seed: created system administrator "${username}". They must change the password at first sign-in.`)
}

/* ------------------------------------------------------------------ */
/* P2 reference data                                                   */
/* ------------------------------------------------------------------ */

const SUB_COUNTIES = ["Voi", "Mwatate", "Wundanyi", "Taveta"]

/** Requirements §6.1. Sub-counties not confirmed yet (decision 16 Dec 2026): set them on the Sites screen. */
const SITES = [
  { name: "MRF", type: "mrf" },
  { name: "Chakaleri dumpsite", type: "dumpsite" },
  { name: "Riata dumpsite", type: "dumpsite" },
] as const

/** Requirements §6.1 seed list (to be confirmed against the 2022 UN-Habitat audit). */
const MATERIALS = [
  { code: "ORG", name: "Organic / food and garden", group: "organic", isRecyclable: false, isOrganic: true },
  { code: "PAP", name: "Paper and cardboard", group: "paper" },
  { code: "PET", name: "Plastic – PET bottles", group: "plastics" },
  { code: "HDPE", name: "Plastic – HDPE", group: "plastics" },
  { code: "LDPE", name: "Plastic – LDPE / film", group: "plastics" },
  { code: "PP", name: "Plastic – PP", group: "plastics" },
  { code: "PLO", name: "Plastic – other", group: "plastics" },
  { code: "GLS", name: "Glass", group: "glass" },
  { code: "FER", name: "Metal – ferrous (steel/tin)", group: "metals" },
  { code: "ALU", name: "Metal – non-ferrous (aluminium, copper)", group: "metals" },
  { code: "TXT", name: "Textiles", group: "other" },
  { code: "EWS", name: "E-waste", group: "other" },
  { code: "OTH", name: "Other", group: "other", isRecyclable: false },
  { code: "RES", name: "Residual (non-recyclable)", group: "residual", isRecyclable: false },
] as const

/** One SAMPLE ward per sub-county, so the ward picker can be tried. */
const SAMPLE_WARDS = SUB_COUNTIES.map((sc) => ({ subCounty: sc, name: `SAMPLE ward (${sc})` }))

const SAMPLE_VEHICLES = [
  { registration: "SAMPLE1", type: "truck", owner: "county", capacityKg: "7000.00" },
  { registration: "SAMPLE2", type: "tractor", owner: "county", capacityKg: null },
] as const

const SAMPLE_BUYERS = [
  { name: "SAMPLE recycler", type: "recycler", materials: ["PET", "HDPE", "PP"] },
  { name: "SAMPLE scrap dealer", type: "aggregator", materials: ["FER", "ALU"] },
] as const

async function seedReferenceData() {
  const { default: db } = await import("./drizzle")
  const s = await import("./schema")
  const { inArray } = await import("drizzle-orm")

  const created: Array<{ model: string; id: string; after: Record<string, unknown> }> = []
  const note = (model: string, rows: Array<{ id: string } & Record<string, unknown>>) =>
    rows.forEach(({ id, ...after }) => created.push({ model, id, after }))

  // Each insert skips rows whose unique key already exists, so re-running adds nothing.
  note("sub_county", await db.insert(s.subCounty).values(SUB_COUNTIES.map((name) => ({ name }))).onConflictDoNothing().returning({ id: s.subCounty.id, name: s.subCounty.name }))
  const subCounties = await db.select({ id: s.subCounty.id, name: s.subCounty.name }).from(s.subCounty)
  const subCountyId = (name: string) => subCounties.find((r) => r.name === name)?.id

  note("site", await db.insert(s.site).values(SITES.map((x) => ({ ...x }))).onConflictDoNothing().returning({ id: s.site.id, name: s.site.name, type: s.site.type }))

  note(
    "material_category",
    await db
      .insert(s.materialCategory)
      .values(MATERIALS.map((m, i) => ({ isRecyclable: true, isOrganic: false, ...m, sortOrder: (i + 1) * 10 })))
      .onConflictDoNothing()
      .returning({ id: s.materialCategory.id, code: s.materialCategory.code, name: s.materialCategory.name })
  )

  const wards = SAMPLE_WARDS.flatMap((w) => {
    const id = subCountyId(w.subCounty)
    return id ? [{ name: w.name, subCountyId: id }] : []
  })
  note("ward", await db.insert(s.ward).values(wards).onConflictDoNothing().returning({ id: s.ward.id, name: s.ward.name }))

  note("vehicle", await db.insert(s.vehicle).values(SAMPLE_VEHICLES.map((v) => ({ ...v }))).onConflictDoNothing().returning({ id: s.vehicle.id, registration: s.vehicle.registration }))

  const newBuyers = await db
    .insert(s.buyer)
    .values(SAMPLE_BUYERS.map(({ name, type }) => ({ name, type })))
    .onConflictDoNothing()
    .returning({ id: s.buyer.id, name: s.buyer.name })
  note("buyer", newBuyers)
  if (newBuyers.length) {
    const codes = [...new Set(SAMPLE_BUYERS.flatMap((b) => [...b.materials]))]
    const mats = await db.select({ id: s.materialCategory.id, code: s.materialCategory.code }).from(s.materialCategory).where(inArray(s.materialCategory.code, codes))
    const links = newBuyers.flatMap((nb) => {
      const def = SAMPLE_BUYERS.find((b) => b.name === nb.name)!
      return mats.filter((m) => (def.materials as readonly string[]).includes(m.code)).map((m) => ({ buyerId: nb.id, materialId: m.id }))
    })
    if (links.length) await db.insert(s.buyerMaterial).values(links).onConflictDoNothing()
  }

  if (created.length) {
    await db.insert(s.auditLog).values(
      created.map((c) => ({ userId: null, username: "seed", action: "create" as const, model: c.model, recordId: c.id, changes: { before: null, after: c.after } }))
    )
  }
  const counts = created.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.model]: (acc[c.model] ?? 0) + 1 }), {})
  console.log(
    created.length
      ? `Seed: reference data added: ${Object.entries(counts).map(([m, n]) => `${n} ${m}`).join(", ")}.`
      : "Seed: reference data already present; nothing to do."
  )
}

async function main() {
  const { pool } = await import("./drizzle")
  try {
    await seedAdmin()
    await seedReferenceData()
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
