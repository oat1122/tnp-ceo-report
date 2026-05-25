/**
 * `quotations` — sales quotations. Used for revenue aggregation.
 *
 * Source: 2025_08_05_000001_create_quotations_table.php (+ many ALTER
 * migrations 2025-08 to 2025-09). This file maps the FIELDS THE SALES
 * REPORT ACTUALLY READS — not all fields. Add more as queries demand.
 *
 * Active-row filter: `status NOT IN ('draft', 'rejected')` for revenue.
 * This table does NOT use Laravel's SoftDeletes trait — there is no
 * `deleted_at` column. Verified via `DESCRIBE quotations` (2026-05).
 */

import {
  char,
  date,
  decimal,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const quotations = mysqlTable("quotations", {
  id: char("id", { length: 36 }).primaryKey(),
  number: varchar("number", { length: 50 }).notNull(),

  // Foreign keys
  // The legacy column was `pricing_request_id`; migration 2025_08_08_000004
  // dropped it and the row now lives in `primary_pricing_request_id` (see
  // 2025_08_08_131803). The companion `primary_pricing_request_ids` (JSON)
  // is the migration's path toward many-to-many — not needed by reports yet.
  primaryPricingRequestId: char("primary_pricing_request_id", { length: 36 }),
  customerId: char("customer_id", { length: 36 }),

  // Status + amounts (the columns reports care about)
  status: mysqlEnum("status", [
    "draft",
    "pending_review",
    "approved",
    "rejected",
    "sent",
    "completed",
  ]).default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).default("0"),
  totalAmount: decimal("total_amount", { precision: 15, scale: 2 }).default("0"),
  depositPercentage: int("deposit_percentage").default(0),
  depositAmount: decimal("deposit_amount", { precision: 15, scale: 2 }).default(
    "0",
  ),
  paymentTerms: varchar("payment_terms", { length: 50 }),
  dueDate: date("due_date"),
  notes: text("notes"),

  // Customer snapshot (autofilled at quote creation)
  customerCompany: varchar("customer_company", { length: 255 }),

  // Audit
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type Quotation = typeof quotations.$inferSelect;
