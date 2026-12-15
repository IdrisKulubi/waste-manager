import * as schema from "./schema";
import { Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";

/**
 * Database connection.
 *
 * DATABASE_DRIVER=neon (default): Neon serverless driver over WebSocket (Vercel + Neon).
 * DATABASE_DRIVER=pg: plain node-postgres, for any PostgreSQL 16 server
 *   (local Postgres, or the County's own server — requirements.md §11).
 *
 * Both expose the same Drizzle query API, so app code never needs to know which is used.
 */
const connectionString = process.env.POSTGRES_URL;
if (!connectionString && process.env.NODE_ENV !== "test") {
  // Not a throw: `next build` in CI imports this module without a database.
  console.warn("POSTGRES_URL is not set. Copy .env.example to .env.local and fill it in.");
}

const poolConfig = {
  connectionString,
  max: Number(process.env.POSTGRES_POOL_MAX || 10),
  idleTimeoutMillis: Number(process.env.POSTGRES_IDLE_TIMEOUT || 30000),
  connectionTimeoutMillis: 5000,
};

const driver = process.env.DATABASE_DRIVER === "pg" ? "pg" : "neon";

function createDb(): { pool: PgPool | NeonPool; db: NodePgDatabase<typeof schema> } {
  if (driver === "pg") {
    const pool = new PgPool(poolConfig);
    return { pool, db: drizzlePg(pool, { schema }) };
  }
  const pool = new NeonPool(poolConfig);
  // Same query API as the pg variant; typed as one so callers see a single type.
  return { pool, db: drizzleNeon(pool, { schema }) as unknown as NodePgDatabase<typeof schema> };
}

// Reuse one pool across hot reloads in dev.
const globalForDb = globalThis as unknown as { __db?: ReturnType<typeof createDb> };
const { pool, db } = globalForDb.__db ?? createDb();
if (process.env.NODE_ENV !== "production") globalForDb.__db = { pool, db };

export type Database = typeof db;
export { pool, driver };
export default db;
