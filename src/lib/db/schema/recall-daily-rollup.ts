/**
 * `recall_daily_rollup` — aggregated daily counts of recall status
 * per (snapshot_date, source, manage_by). Owned by tnp-ceo-report:
 * DDL is in Laravel, but the rollup writer is a Next.js Route Handler
 * triggered by external cron (see /api/cron/recall-rollup).
 *
 * Source migration:
 *   tnp-backend/database/migrations/2026_05_08_000001_replace_recall_status_histories_with_daily_rollup.php
 *
 * Active-row filter: none — every row is a real bucket. The PK
 * (snapshot_date, source, manage_by) makes UPSERT (ON DUPLICATE KEY
 * UPDATE) idempotent.
 */

import {
  bigint,
  date,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  timestamp,
} from "drizzle-orm/mysql-core";

export const recallDailyRollup = mysqlTable(
  "recall_daily_rollup",
  {
    snapshotDate: date("snapshot_date").notNull(),
    source: mysqlEnum("source", [
      "sales",
      "telesales",
      "online",
      "office",
    ]).notNull(),
    manageBy: bigint("manage_by", {
      mode: "number",
      unsigned: true,
    }).notNull(),
    totalCustomers: int("total_customers", { unsigned: true })
      .notNull()
      .default(0),
    overdueCount: int("overdue_count", { unsigned: true })
      .notNull()
      .default(0),
    inCriteriaCount: int("in_criteria_count", { unsigned: true })
      .notNull()
      .default(0),
    recallsMadeCount: int("recalls_made_count", { unsigned: true })
      .notNull()
      .default(0),
    createdAt: timestamp("created_at"),
    updatedAt: timestamp("updated_at"),
  },
  (table) => [
    primaryKey({
      columns: [table.snapshotDate, table.source, table.manageBy],
      name: "pk_recall_daily_rollup",
    }),
  ],
);

export type RecallDailyRollup = typeof recallDailyRollup.$inferSelect;
