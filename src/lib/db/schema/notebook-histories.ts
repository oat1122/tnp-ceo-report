/**
 * `notebook_histories` — append-only audit log for `notebooks`.
 * Every create/update/delete to a notebook lands here as one row.
 *
 * Source migration:
 *   tnp-backend/database/migrations/2026_02_03_172146_create_notebook_histories_table.php
 *
 * Action values seen in the wild:
 *   - 'created'                  — notebook row inserted
 *   - 'updated'                  — any field changed
 *   - 'deleted'                  — notebook removed (this is the only
 *                                  "deletion" signal; notebooks has no
 *                                  soft-delete column)
 *   - 'customer_info_updated'    — secondary auto-update; FE PDF excludes
 *                                  these because they're noise
 *
 * Active-row filter (for activity counts in team reports):
 *   action IN ('created', 'updated')
 */

import {
  bigint,
  json,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const notebookHistories = mysqlTable("notebook_histories", {
  id: bigint("id", { mode: "number", unsigned: true })
    .primaryKey()
    .autoincrement(),
  notebookId: bigint("notebook_id", { mode: "number", unsigned: true }).notNull(),
  action: varchar("action", { length: 255 }).notNull(),
  oldValues: json("old_values"),
  newValues: json("new_values"),
  actionBy: bigint("action_by", { mode: "number", unsigned: true }),
  ipAddress: varchar("ip_address", { length: 255 }),
  userAgent: varchar("user_agent", { length: 255 }),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type NotebookHistory = typeof notebookHistories.$inferSelect;
