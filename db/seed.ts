/**
 * `npm run db:seed` — loads the starting data into an empty, migrated database.
 *
 * Safe to run more than once: every step must check before it inserts.
 *
 * Planned steps:
 *   P1  first system administrator from SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD
 *   P2  sub-counties, wards, sites, material categories (requirements §8)
 */
import { cwd } from "node:process"
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(cwd())

async function main() {
  const { pool } = await import("./drizzle")
  try {
    // Steps are added in P1 and P2.
    console.log("Seed: nothing to seed yet (admin user arrives in P1, reference lists in P2).")
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
