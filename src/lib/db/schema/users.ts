/**
 * `users` — system user accounts. Joined to master_customers via
 * `cus_manage_by` and `cus_allocated_by` columns.
 *
 * Source: 2025_03_27_112631_create_users_table.php
 *
 * Active-row filter: `userIsEnable = true AND userIsDeleted = false`.
 * NOT using Laravel SoftDeletes — uses custom flags.
 */

import {
  bigint,
  boolean,
  char,
  int,
  mysqlEnum,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  userId: bigint("user_id", { mode: "number", unsigned: true })
    .primaryKey()
    .autoincrement(),
  userUuid: char("user_uuid", { length: 36 }),
  username: varchar("username", { length: 255 }).notNull(),
  // password — intentionally NOT mapped here. Reads from this service must
  // not surface password hashes anywhere. If you need auth, go through
  // Laravel /auth/me (see laravel-api-client.md).
  role: mysqlEnum("role", [
    "admin",
    "manager",
    "production",
    "graphic",
    "sale",
    "technician",
  ]),
  userEmpNo: varchar("user_emp_no", { length: 20 }),
  userFirstname: varchar("user_firstname", { length: 50 }),
  userLastname: varchar("user_lastname", { length: 50 }),
  userPhone: varchar("user_phone", { length: 50 }),
  userNickname: varchar("user_nickname", { length: 50 }),
  userPosition: varchar("user_position", { length: 100 }),

  // ── Soft-delete equivalents ──
  enable: mysqlEnum("enable", ["Y", "N"]).default("Y"),
  userIsEnable: boolean("user_is_enable").default(true),
  deleted: int("deleted").default(0),
  userIsDeleted: boolean("user_is_deleted").default(false),

  // ── Audit ──
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
  userCreatedDate: timestamp("user_created_date"),
  userCreatedBy: bigint("user_created_by", { mode: "number" }),
  userUpdatedDate: timestamp("user_updated_date"),
  userUpdatedBy: bigint("user_updated_by", { mode: "number" }),
});

export type User = typeof users.$inferSelect;
