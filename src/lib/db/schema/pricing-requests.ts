/**
 * `pricing_requests` — customer price-quote requests submitted by sales,
 * priced by the pricing department, and (when priced) converted into
 * quotations via the `quotation_pricing_requests` junction.
 *
 * Source: tnp-backend Laravel migration
 *   2025_03_27_112631_create_pricing_requests_table.php
 *
 * Active-row filter: `prIsDeleted = false` (no Laravel SoftDeletes — boolean
 * flag instead, same pattern as `master_customers.cusIsUse`).
 *
 * Status: foreign key to `master_status` (filter `master_status.statusType = 1`).
 * The lifecycle (รอส่งคำขอ → รอทำราคา → ได้ราคาแล้ว → quotation, with
 * "แก้ไขรอทำราคา" / "ทำราคาไม่ได้" / "ปฏิเสธงาน" branches) is tracked solely
 * via this FK — there is NO status history table, so per-status time-in-state
 * cannot be measured directly. Use `prUpdatedDate - prCreatedDate` as a coarse
 * aging proxy (good enough for "stuck PRs" buckets).
 *
 * Note: `prQuantity` is varchar(10) in MySQL, not an integer. Sales sometimes
 * type ranges like "100-150" or "ประมาณ 200". Treat as string in queries; if
 * you need a numeric sum cast carefully on the SQL side.
 */

import {
  boolean,
  char,
  datetime,
  mysqlTable,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const pricingRequests = mysqlTable("pricing_requests", {
  prId: char("pr_id", { length: 36 }).primaryKey(),

  // Foreign keys
  prCusId: char("pr_cus_id", { length: 36 }),
  prMpcId: char("pr_mpc_id", { length: 36 }),
  prStatusId: char("pr_status_id", { length: 36 }),

  // Identifying / display
  prNo: varchar("pr_no", { length: 20 }),
  prWorkName: varchar("pr_work_name", { length: 100 }),

  // Specs (kept for drill-down / display only — reports don't aggregate these)
  prPattern: varchar("pr_pattern", { length: 255 }),
  prFabricType: varchar("pr_fabric_type", { length: 255 }),
  prColor: varchar("pr_color", { length: 255 }),
  prSizes: varchar("pr_sizes", { length: 255 }),
  // ⚠️ varchar(10) — values like "100", "100-150", "ประมาณ 200" — NOT integer
  prQuantity: varchar("pr_quantity", { length: 10 }),
  prDueDate: datetime("pr_due_date"),

  // Screening / decoration techniques (display only)
  prSilk: varchar("pr_silk", { length: 255 }),
  prDft: varchar("pr_dft", { length: 255 }),
  prEmbroider: varchar("pr_embroider", { length: 255 }),
  prSub: varchar("pr_sub", { length: 255 }),
  prOtherScreen: varchar("pr_other_screen", { length: 255 }),

  prImage: varchar("pr_image", { length: 255 }),

  // Soft-delete equivalent
  prIsDeleted: boolean("pr_is_deleted").default(false),

  // Audit (UUID FKs to users.user_uuid — note this differs from masterCustomers
  // which uses bigint user IDs; the Pricing module is UUID-based throughout)
  prCreatedDate: timestamp("pr_created_date"),
  prCreatedBy: char("pr_created_by", { length: 36 }),
  prUpdatedDate: timestamp("pr_updated_date"),
  prUpdatedBy: char("pr_updated_by", { length: 36 }),
});

export type PricingRequest = typeof pricingRequests.$inferSelect;
