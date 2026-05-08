/**
 * `relation_user_roles` — junction: user × role (legacy).
 *
 * Source: 2025_03_27_112631_create_relation_user_roles_table.php
 */

import { char, mysqlTable, timestamp } from "drizzle-orm/mysql-core";

export const relationUserRoles = mysqlTable("relation_user_roles", {
  rurId: char("rur_id", { length: 36 }).primaryKey(),
  rurUserId: char("rur_user_id", { length: 36 }),
  rurRoleId: char("rur_role_id", { length: 36 }),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type RelationUserRole = typeof relationUserRoles.$inferSelect;
