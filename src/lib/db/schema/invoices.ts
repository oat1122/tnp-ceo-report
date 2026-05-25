/**
 * `invoices` — billing records. Used for paid-revenue aggregation.
 *
 * Source: 2025_08_05_000002_create_invoices_table.php (+ ALTER migrations).
 * This file maps the FIELDS THE SALES REPORT READS — extend as needed.
 *
 * Active-row filter: `status IN ('partial_paid', 'fully_paid')` for paid revenue.
 * This table does NOT use Laravel's SoftDeletes trait — there is no
 * `deleted_at` column. Verified via `DESCRIBE invoices` (2026-05).
 */

import {
  char,
  date,
  decimal,
  mysqlEnum,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const invoices = mysqlTable("invoices", {
  id: char("id", { length: 36 }).primaryKey(),
  number: varchar("number", { length: 50 }).notNull(),

  // Foreign keys
  quotationId: char("quotation_id", { length: 36 }),
  customerId: char("customer_id", { length: 36 }),

  // Status + amounts
  status: mysqlEnum("status", [
    "draft",
    "pending",
    "approved",
    "sent",
    "partial_paid",
    "fully_paid",
    "overdue",
  ]).default("draft"),
  subtotal: decimal("subtotal", { precision: 15, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 15, scale: 2 }).default("0"),
  totalAmount: decimal("total_amount", { precision: 15, scale: 2 }).default("0"),
  paidAmount: decimal("paid_amount", { precision: 15, scale: 2 }).default("0"),
  dueDate: date("due_date"),

  // Customer snapshot
  customerCompany: varchar("customer_company", { length: 255 }),

  // Audit
  createdAt: timestamp("created_at"),
  updatedAt: timestamp("updated_at"),
});

export type Invoice = typeof invoices.$inferSelect;
