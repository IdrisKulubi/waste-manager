/**
 * `npm run db:demo -- --yes` — loads about two months of DEMO data (ending yesterday,
 * Nairobi time) and one demo account per role into the database in POSTGRES_URL, for
 * the test server and workshop 1 (P8). Meant for the TEST database only: the records
 * stay there (members cannot be deleted). Refuses to run twice on the same database.
 *
 * Needs DEMO_PASSWORD (the shared password for new demo accounts) in your shell or
 * .env.local. It is never printed. Options: --end YYYY-MM-DD to choose the last day.
 */
import { argv, cwd, exit } from "node:process"
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(cwd())

function option(name: string): string | undefined {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

async function main() {
  const url = process.env.POSTGRES_URL
  if (!url) throw new Error("POSTGRES_URL is not set.")
  const host = new URL(url).hostname

  const { addDays, isDateString, todayNairobi } = await import("../src/lib/time")
  const end = option("--end") ?? addDays(todayNairobi(), -1)
  if (!isDateString(end)) throw new Error("--end must be a date like 2027-01-10.")

  const { buildDemoPlan, DEMO_ACCOUNTS } = await import("./demo/plan")
  const plan = buildDemoPlan(end)

  if (!argv.includes("--yes")) {
    console.log(`This adds DEMO data for ${plan.from} to ${plan.to} (${plan.trips.length} truck trips, ${plan.members.length} members, ${plan.deliveries.length} deliveries …)`)
    console.log(`and the demo accounts ${DEMO_ACCOUNTS.map((a) => a.username).join(", ")} to the database at ${host}.`)
    console.log("Use the TEST database only. Run again with --yes to go ahead.")
    exit(1)
  }

  const password = process.env.DEMO_PASSWORD ?? ""
  const { BCRYPT_COST, passwordProblems } = await import("../src/lib/auth/credentials")
  const problems = passwordProblems(password)
  if (problems.length) throw new Error(`Set DEMO_PASSWORD (the shared password for the demo accounts): ${problems.join(" ")}`)
  const bcrypt = (await import("bcryptjs")).default
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST)

  const { default: db } = await import("./drizzle")
  const { appUser } = await import("./schema")
  const { asc, eq } = await import("drizzle-orm")
  const [admin] = await db.select({ id: appUser.id }).from(appUser).where(eq(appUser.role, "sys_admin")).orderBy(asc(appUser.createdAt)).limit(1)
  if (!admin) throw new Error("No system administrator in this database: run npm run db:seed first.")

  const { loadDemo } = await import("./demo/load")
  const result = await loadDemo(db, plan, { passwordHash, adminId: admin.id })

  console.log(`Loaded DEMO data for ${plan.from} to ${plan.to} into ${host}:`)
  for (const [k, v] of Object.entries(result.counts)) console.log(`  ${k.padEnd(11)} ${v}`)
  if (result.accountsCreated.length) console.log(`Created demo accounts (password = DEMO_PASSWORD): ${result.accountsCreated.join(", ")}`)
  if (result.accountsKept.length) console.log(`Already existed, left unchanged: ${result.accountsKept.join(", ")}`)
  exit(0)
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e)
  exit(1)
})
