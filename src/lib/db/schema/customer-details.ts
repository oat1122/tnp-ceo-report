/**
 * `customer_details` — per-customer follow-up state.
 *
 * Source: tnp-backend Laravel migrations
 *   2025_03_27_112631_create_customer_details_table.php
 *
 * Active-row filter: `cd_is_use = true`. NOT Laravel SoftDeletes
 * (no deleted_at). One row per customer (FK = cd_cus_id).
 *
 * Recall semantics (used by /sales/customer-care):
 *   - `cd_last_datetime < NOW()` → waiting / overdue (รอกด recall)
 *   - `cd_last_datetime >= NOW()` → in criteria (อยู่ในเกณฑ์)
 *   - `cd_updated_date BETWEEN [start, end]` → recall ที่ทำในช่วงนั้น
 */

import {
  bigint,
  boolean,
  char,
  datetime,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

export const customerDetails = mysqlTable("customer_details", {
  cdId: char("cd_id", { length: 36 }).primaryKey(),
  cdCusId: char("cd_cus_id", { length: 36 }),

  // Recall timing
  cdLastDatetime: datetime("cd_last_datetime"),

  // Free-text fields (rarely read by reports)
  cdNote: varchar("cd_note", { length: 255 }),
  cdRemark: text("cd_remark"),

  // Active-row equivalent
  cdIsUse: boolean("cd_is_use").default(true),

  // Audit
  cdCreatedDate: timestamp("cd_created_date"),
  cdCreatedBy: bigint("cd_created_by", { mode: "number" }),
  cdUpdatedDate: timestamp("cd_updated_date"),
  cdUpdatedBy: bigint("cd_updated_by", { mode: "number" }),
});

export type CustomerDetail = typeof customerDetails.$inferSelect;
