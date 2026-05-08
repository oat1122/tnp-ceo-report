/**
 * `relation_customer_users` — junction: customer × user (multi-handler).
 *
 * Source: 2025_03_27_112631_create_relation_customer_users_table.php
 */

import {
  bigint,
  boolean,
  char,
  mysqlTable,
  timestamp,
} from "drizzle-orm/mysql-core";

export const relationCustomerUsers = mysqlTable("relation_customer_users", {
  rcsId: char("rcs_id", { length: 36 }).primaryKey(),
  rcsCusId: char("rcs_cus_id", { length: 36 }),
  rcsUserId: bigint("rcs_user_id", { mode: "number" }),
  rcsIsUse: boolean("rcs_is_use").default(true),
  rcsCreatedDate: timestamp("rcs_created_date"),
  rcsUpdatedDate: timestamp("rcs_updated_date"),
});

export type RelationCustomerUser = typeof relationCustomerUsers.$inferSelect;
