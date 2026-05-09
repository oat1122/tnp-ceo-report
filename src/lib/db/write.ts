/**
 * Drizzle DB client — write boundary for the rollup writer ONLY.
 *
 * This is an **architectural exception** to the read-only convention in
 * `.claude/rules/db-access.md`. It exists for ONE table:
 *   `recall_daily_rollup`  (DDL still owned by Laravel)
 *
 * Hard rules for this module:
 *  - Import only from `/api/cron/recall-rollup/route.ts` (the rollup writer).
 *  - Never call `getDbWrite().insert(...)` against any other table.
 *
 * Implementation note (2026-05): the project chose to run with a single
 * `DATABASE_URL` that has full grants — the read/write boundary is
 * enforced by **code review**, not by MySQL privileges. This file stays
 * separate so reviewers can grep for `getDbWrite` to find every write
 * call site.
 *
 * If you find yourself wanting to use this for another write path,
 * STOP — go through Laravel API instead.
 */

import "server-only";

import { db } from ".";

export function getDbWrite() {
  return db;
}
