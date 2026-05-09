/**
 * `recall_action_logs` — append-only event log: every time a Sales user
 * presses "recall" on a customer, one row lands here.
 *
 * Source: tnp-backend Laravel migration
 *   2026_02_27_144009_create_recall_action_logs_table.php
 *
 * This is the **authoritative** source for "how many recalls did
 * <user> make in <range>" — count rows where user_id = X AND
 * created_at BETWEEN [from, to]. Don't proxy through
 * `customer_details.cd_updated_date` — that column updates on ANY
 * UPDATE, not just recalls.
 *
 * Active-row filter: none. Append-only.
 */

import {
  bigint,
  boolean,
  char,
  datetime,
  int,
  mysqlTable,
  text,
  timestamp,
} from "drizzle-orm/mysql-core";

export const recallActionLogs = mysqlTable("recall_action_logs", {
  id: char("id", { length: 36 }).primaryKey(),
  customerId: char("customer_id", { length: 36 }).notNull(),
  userId: bigint("user_id", { mode: "number", unsigned: true }).notNull(),
  previousDatetime: datetime("previous_datetime"),
  newDatetime: datetime("new_datetime").notNull(),
  recallNote: text("recall_note"),
  customerGroupId: char("customer_group_id", { length: 36 }),
  wasOverdue: boolean("was_overdue").default(false),
  daysOverdue: int("days_overdue").default(0),
  createdAt: timestamp("created_at"),
});

export type RecallActionLog = typeof recallActionLogs.$inferSelect;
