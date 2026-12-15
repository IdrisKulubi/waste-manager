import { sql } from "drizzle-orm"
import { connection } from "next/server"
import db, { driver } from "@/db/drizzle"

/**
 * GET /api/health — for uptime checks and after each deploy.
 * 200 when the app and database respond; 503 when the database does not.
 * Never returns connection details or error messages (they can contain hosts).
 */
export async function GET() {
  await connection() // always run at request time, never prerendered

  const started = Date.now()
  let database: "ok" | "down" = "ok"
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
    ])
  } catch (err) {
    database = "down"
    console.error("[health] database check failed:", err instanceof Error ? err.message : err)
  }

  const body = {
    status: database === "ok" ? "ok" : "degraded",
    database,
    driver,
    latencyMs: Date.now() - started,
    time: new Date().toISOString(),
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
  }
  return Response.json(body, {
    status: database === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  })
}
