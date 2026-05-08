/**
 * `user_sub_roles` — junction table: user × sub-role assignments.
 *
 * Source: 2025_12_15_143100_create_user_sub_roles_table.php
 */

import {
  bigint,
  char,
  mysqlTable,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/mysql-core";

export const userSubRoles = mysqlTable(
  "user_sub_roles",
  {
    usrId: char("usr_id", { length: 36 }).primaryKey(),
    usrUserId: bigint("usr_user_id", {
      mode: "number",
      unsigned: true,
    }).notNull(),
    usrSubRoleId: char("usr_sub_role_id", { length: 36 }).notNull(),
    createdAt: timestamp("created_at"),
    createdBy: bigint("created_by", { mode: "number" }),
  },
  (table) => ({
    uniqueUserSubRole: uniqueIndex("unique_user_sub_role").on(
      table.usrUserId,
      table.usrSubRoleId,
    ),
  }),
);

export type UserSubRole = typeof userSubRoles.$inferSelect;
