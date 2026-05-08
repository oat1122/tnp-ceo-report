/**
 * `master_business_types` — business categories for customers.
 * Joined to master_customers via `cus_bt_id`.
 *
 * Source: 2025_06_13_104715_create_master_business_types_table.php
 */

import {
  boolean,
  char,
  int,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const masterBusinessTypes = mysqlTable("master_business_types", {
  btId: char("bt_id", { length: 36 }).primaryKey(),
  btName: varchar("bt_name", { length: 255 }),
  btSort: int("bt_sort"),
  btIsUse: boolean("bt_is_use").default(true),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type MasterBusinessType = typeof masterBusinessTypes.$inferSelect;
