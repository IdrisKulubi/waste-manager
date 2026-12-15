/**
 * `npm run db:seed` — loads the starting data into a migrated database.
 * Safe to run more than once: every step checks before it inserts.
 *
 *   P1  first system administrator from SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD
 *   P2  sub-counties, wards, sites, material categories (requirements §8)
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

async function main() {
  const { pool } = await import("./drizzle")
  try {
    await seedAdmin()
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
