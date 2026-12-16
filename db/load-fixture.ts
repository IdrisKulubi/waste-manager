/**
 * `npm run db:fixture -- --yes` — loads the P7 known-month fixture (October 2026,
 * tests/fixtures/known-month.ts) into the database in POSTGRES_URL, for the P7 exit
 * test. Meant for a Neon TEST BRANCH: the records are test data and stay there
 * (members cannot be deleted). Refuses to run twice on the same database.
 *
 * Point POSTGRES_URL at the test branch first (in your shell, or a separate env file).
 */
import { cwd, argv, exit } from "node:process"
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(cwd())

async function main() {
  const url = process.env.POSTGRES_URL
  if (!url) throw new Error("POSTGRES_URL is not set.")
  const host = new URL(url).hostname
  if (!argv.includes("--yes")) {
    console.log(`This adds the known-month fixture (October 2026, about 40 records and 4 FIXTURE members) to the database at ${host}.`)
    console.log("Use a Neon test branch. Run again with --yes to go ahead.")
    exit(1)
  }
  const { default: db } = await import("./drizzle")
  const { appUser } = await import("./schema")
  const { asc, eq } = await import("drizzle-orm")
  const { loadKnownMonth } = await import("../tests/fixtures/load-known-month")
  const [admin] = await db.select({ id: appUser.id, username: appUser.username }).from(appUser).where(eq(appUser.role, "sys_admin")).orderBy(asc(appUser.createdAt)).limit(1)
  if (!admin) throw new Error("No system administrator in this database: run npm run db:seed first.")
  await loadKnownMonth(db, admin.id)
  console.log(`Loaded the known-month fixture into ${host}, recorded as ${admin.username}.`)
  console.log("Open /dashboard?period=custom&from=2026-10-01&to=2026-10-31 and compare with tests/fixtures/README.md.")
  exit(0)
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  exit(1)
})
