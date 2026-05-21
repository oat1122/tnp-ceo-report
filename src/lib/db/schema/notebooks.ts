/**
 * `notebooks` — CRM activity log entries (calls, follow-ups, lead intake).
 * Each row is one notebook; every field change is audit-trailed in
 * `notebook_histories`.
 *
 * Source migrations (composite):
 *   2026_02_02_134122_create_notebooks_table.php
 *   + many ALTERs (lead-queue fields, customer-care fields, followup,
 *     favorite, fresh-queue, manage_by) under
 *     tnp-backend/database/migrations/2026_*_*notebook*.php
 *
 * Active-row filter: NONE on this table directly. Deletions are signaled
 * by `notebook_histories.action = 'deleted'` — don't try to filter them
 * here; just count what you want from histories.
 *
 * Visibility rules for team-wide reports (matches FE PDF logic):
 *   - hide `nb_entry_type = 'personal_activity'` (private actor notes)
 *   - `nb_workflow` distinguishes 'standard' vs 'lead_queue' (lead intake)
 */

import {
  bigint,
  boolean,
  char,
  date,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const notebooks = mysqlTable("notebooks", {
  id: bigint("id", { mode: "number", unsigned: true })
    .primaryKey()
    .autoincrement(),

  // Activity content
  nbDate: date("nb_date"),
  nbTime: varchar("nb_time", { length: 255 }),
  nbCustomerName: varchar("nb_customer_name", { length: 255 }),
  nbIsOnline: boolean("nb_is_online").notNull().default(false),
  nbAdditionalInfo: text("nb_additional_info"),
  nbContactNumber: varchar("nb_contact_number", { length: 255 }),
  nbEmail: varchar("nb_email", { length: 255 }),
  nbContactPerson: varchar("nb_contact_person", { length: 255 }),
  nbAction: varchar("nb_action", { length: 255 }),
  nbStatus: varchar("nb_status", { length: 255 }),
  nbRemarks: text("nb_remarks"),

  // Follow-up
  nbNextFollowupDate: date("nb_next_followup_date"),
  nbNextFollowupNote: text("nb_next_followup_note"),

  // Flags
  nbIsFavorite: boolean("nb_is_favorite").notNull().default(false),
  nbIsFreshQueue: boolean("nb_is_fresh_queue").notNull().default(false),

  // Workflow / categorization
  nbWorkflow: varchar("nb_workflow", { length: 255 }).notNull().default("standard"),
  nbEntryType: varchar("nb_entry_type", { length: 255 })
    .notNull()
    .default("standard"),

  // Source linkage
  nbSourceType: varchar("nb_source_type", { length: 255 }),
  nbSourceCustomerId: char("nb_source_customer_id", { length: 36 }),
  nbSourceNotebookId: bigint("nb_source_notebook_id", {
    mode: "number",
    unsigned: true,
  }),
  nbLeadPayload: json("nb_lead_payload"),

  // Lead-queue lifecycle
  nbClaimedAt: timestamp("nb_claimed_at"),
  // NOTE: int(11) in MySQL — schema mismatch with users.user_id (bigint
  // unsigned). Live with it; cast at JOIN time.
  nbManageBy: int("nb_manage_by"),
  nbConvertedAt: timestamp("nb_converted_at"),
  nbConvertedCustomerId: char("nb_converted_customer_id", { length: 36 }),

  // Audit
  createdBy: bigint("created_by", { mode: "number", unsigned: true }),
  updatedBy: bigint("updated_by", { mode: "number", unsigned: true }),
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type Notebook = typeof notebooks.$inferSelect;
