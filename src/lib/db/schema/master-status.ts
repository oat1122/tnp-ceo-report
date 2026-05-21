/**
 * `master_status` — generic status lookup keyed by `statusType`.
 *
 * Source: tnp-backend Laravel migration
 *   2025_03_27_112631_create_master_status_table.php
 *
 * `statusType` partitions the table:
 *   1 = pricing request statuses (used by `pricing_requests.prStatusId`)
 *   (other types may be added by the backend — filter explicitly)
 *
 * The Pricing report only joins this table for label lookup. Hardcoded UUIDs
 * for the 6 known PR statuses live in `app/(dashboard)/pricing/_queries.ts`
 * (mirror of tnp-backend `PricingController` constants — keep in sync if
 * Laravel adds/renames a status).
 *
 * Active-row filter: `statusIsDeleted = false`.
 */

import {
  boolean,
  char,
  mysqlTable,
  text,
  timestamp,
  tinyint,
  varchar,
} from "drizzle-orm/mysql-core";

export const masterStatus = mysqlTable("master_status", {
  statusId: char("status_id", { length: 36 }).primaryKey(),
  statusName: varchar("status_name", { length: 100 }),
  statusRemark: text("status_remark"),
  statusType: tinyint("status_type"),
  statusIsDeleted: boolean("status_is_deleted").default(false),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type MasterStatus = typeof masterStatus.$inferSelect;
