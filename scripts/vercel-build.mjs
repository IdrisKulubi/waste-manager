/**
 * Vercel build (`npm run vercel-build`; Vercel runs it instead of `build` when it exists).
 *
 * Applies database migrations first, but only when BOTH hold:
 *   - VERCEL_ENV is "production" (a merge to master), never for preview branches, and
 *   - MIGRATE_ON_DEPLOY is "1" in that Vercel project's environment variables.
 * The migrations run against that environment's POSTGRES_URL, before the new code is
 * built, so the new code never runs against an old schema. A failed migration fails
 * the build, and the old deployment stays live. See docs/deploy.md.
 */
import { spawnSync } from "node:child_process"

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

const env = process.env.VERCEL_ENV ?? "local"
if (env === "production" && process.env.MIGRATE_ON_DEPLOY === "1") {
  if (!process.env.POSTGRES_URL) {
    console.error("[vercel-build] MIGRATE_ON_DEPLOY=1 but POSTGRES_URL is not set.")
    process.exit(1)
  }
  console.log(`[vercel-build] Applying migrations to ${new URL(process.env.POSTGRES_URL).hostname} …`)
  run("npx", ["drizzle-kit", "migrate"])
} else {
  console.log(`[vercel-build] Migrations skipped (VERCEL_ENV=${env}, MIGRATE_ON_DEPLOY=${process.env.MIGRATE_ON_DEPLOY ?? "unset"}).`)
}

run("npx", ["next", "build"])
