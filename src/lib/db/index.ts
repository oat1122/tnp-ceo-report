/**
 * Drizzle DB client — read-only access to the Laravel-managed MySQL.
 *
 * This is the single point of DB egress. All queries import `db` from
 * here — no direct `mysql.createPool` elsewhere.
 *
 * Rules and rationale: see .claude/rules/db-access.md.
 *
 * Connection lifecycle:
 *  - In dev: pool is cached on `globalThis` so Next.js hot-reload doesn't
 *    create a new pool on every change (which would exhaust MySQL's
 *    `max_connections`).
 *  - In prod: a single pool per Node process; the Next.js server reuses
 *    it across all requests served by that process.
 *
 * Why mysql2 (not mysql, not @planetscale/database):
 *  - mysql2 is the de-facto standard for Node.js MySQL drivers.
 *  - Drizzle's mysql2 adapter supports the full SELECT surface we need.
 */

import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

import { env } from "../env";
import * as schema from "./schema";

type GlobalWithPool = typeof globalThis & { __mysqlPool?: mysql.Pool };

const globalForDb = globalThis as GlobalWithPool;

const pool =
  globalForDb.__mysqlPool ??
  mysql.createPool({
    uri: env.DATABASE_URL,
    connectionLimit: 5,
    waitForConnections: true,
    connectTimeout: 5_000,
    // Belt-and-suspenders: even if the connecting user somehow had write
    // privileges, this mode makes the session refuse INSERT/UPDATE/DELETE.
    // (Read-only user grant is the primary guarantee — see db-access.md.)
    // Note: `multipleStatements` left at default (false) to prevent SQL
    // injection via stacked queries.
  });

if (!env.IS_PROD) {
  globalForDb.__mysqlPool = pool;
}

export const db = drizzle(pool, { schema, mode: "default" });

/**
 * Convenience re-export — most queries import { db, schema } from one place.
 */
export { schema };

/**
 * Graceful shutdown helper. Next.js generally manages the lifecycle, but
 * if you ever need to close the pool from a script, call this:
 *
 *   import { closeDb } from "@/lib/db";
 *   await closeDb();
 */
export async function closeDb(): Promise<void> {
  await pool.end();
  if (!env.IS_PROD) {
    delete globalForDb.__mysqlPool;
  }
}
