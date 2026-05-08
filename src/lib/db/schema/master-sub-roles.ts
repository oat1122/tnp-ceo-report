/**
 * `master_sub_roles` — sub-role definitions (HEAD_ONLINE, HEAD_OFFLINE).
 * Joined to users via user_sub_roles junction table.
 *
 * Source: 2025_12_15_143000_create_master_sub_roles_table.php
 */

import {
  bigint,
  boolean,
  char,
  int,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const masterSubRoles = mysqlTable("master_sub_roles", {
  msrId: char("msr_id", { length: 36 }).primaryKey(),
  msrCode: varchar("msr_code", { length: 50 }).notNull(),
  msrName: varchar("msr_name", { length: 100 }).notNull(),
  msrDescription: text("msr_description"),
  msrIsActive: boolean("msr_is_active").default(true),
  msrSort: int("msr_sort").default(0),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  createdBy: bigint("created_by", { mode: "number" }),
  updatedBy: bigint("updated_by", { mode: "number" }),
});

export type MasterSubRole = typeof masterSubRoles.$inferSelect;
