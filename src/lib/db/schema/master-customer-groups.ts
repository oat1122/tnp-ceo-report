/**
 * `master_customer_groups` — customer grouping for recall scheduling.
 * Joined to master_customers via `cus_mcg_id`.
 *
 * Source: 2025_03_27_112631_create_master_customer_groups_table.php
 *         2025_06_16_000001_add_grade_c_and_d_to_master_customer_groups.php
 */

import {
  boolean,
  char,
  mysqlTable,
  timestamp,
  tinyint,
  varchar,
} from "drizzle-orm/mysql-core";

export const masterCustomerGroups = mysqlTable("master_customer_groups", {
  mcgId: char("mcg_id", { length: 36 }).primaryKey(),
  mcgName: varchar("mcg_name", { length: 255 }),
  mcgRemark: varchar("mcg_remark", { length: 255 }),
  mcgRecallDefault: varchar("mcg_recall_default", { length: 255 }),
  mcgSort: tinyint("mcg_sort"),
  mcgIsUse: boolean("mcg_is_use").default(true),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type MasterCustomerGroup = typeof masterCustomerGroups.$inferSelect;
