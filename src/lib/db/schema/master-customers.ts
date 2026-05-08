/**
 * `master_customers` — primary table for the sales report.
 *
 * Source of truth: tnp-backend Laravel migrations
 *   2025_03_27_112631_create_master_customers_table.php
 *   2025_06_13_104908_add_business_type_id_to_master_customers_table.php
 *   2025_12_01_112455_add_telesales_fields_to_master_customers_table.php
 *
 * Active-row filter: `cusIsUse = true`. This table does NOT use Laravel's
 * SoftDeletes trait — there's no `deleted_at`. Filter by `cusIsUse` instead.
 */

import {
  bigint,
  boolean,
  char,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  tinyint,
  varchar,
} from "drizzle-orm/mysql-core";

export const masterCustomers = mysqlTable("master_customers", {
  cusId: char("cus_id", { length: 36 }).primaryKey(),
  cusMcgId: char("cus_mcg_id", { length: 36 }),
  cusNo: char("cus_no", { length: 10 }),
  cusChannel: tinyint("cus_channel"),

  // ── Telesales / Sales fields (added 2025-12-01) ──
  cusSource: mysqlEnum("cus_source", [
    "sales",
    "telesales",
    "online",
    "office",
  ]).default("sales"),
  cusAllocationStatus: mysqlEnum("cus_allocation_status", [
    "pool",
    "allocated",
  ]).default("allocated"),
  cusAllocatedBy: bigint("cus_allocated_by", { mode: "number", unsigned: true }),
  cusAllocatedAt: timestamp("cus_allocated_at"),

  // ── Business type (added 2025-06-13) ──
  cusBtId: char("cus_bt_id", { length: 36 }),

  // ── Original fields ──
  cusFirstname: varchar("cus_firstname", { length: 100 }),
  cusLastname: varchar("cus_lastname", { length: 100 }),
  cusName: varchar("cus_name", { length: 100 }),
  cusDepart: varchar("cus_depart", { length: 100 }),
  cusCompany: varchar("cus_company", { length: 255 }),
  cusTel1: char("cus_tel_1", { length: 20 }),
  cusTel2: char("cus_tel_2", { length: 20 }),
  cusEmail: varchar("cus_email", { length: 100 }),
  cusTaxId: char("cus_tax_id", { length: 13 }),
  cusProId: char("cus_pro_id", { length: 36 }),
  cusDisId: char("cus_dis_id", { length: 36 }),
  cusSubId: char("cus_sub_id", { length: 36 }),
  cusZipCode: char("cus_zip_code", { length: 5 }),
  cusAddress: text("cus_address"),
  cusManageBy: bigint("cus_manage_by", { mode: "number" }),

  // ── Soft-delete equivalent ──
  cusIsUse: boolean("cus_is_use").default(true),

  // ── Audit ──
  cusCreatedDate: timestamp("cus_created_date"),
  cusCreatedBy: bigint("cus_created_by", { mode: "number" }),
  cusUpdatedDate: timestamp("cus_updated_date"),
  cusUpdatedBy: bigint("cus_updated_by", { mode: "number" }),
});

export type MasterCustomer = typeof masterCustomers.$inferSelect;
