/**
 * `quotation_pricing_requests` — many-to-many junction between `quotations`
 * and `pricing_requests`. One quotation can bundle several PRs; one PR can
 * be referenced from multiple quotations (rare but allowed).
 *
 * ⚠️  **PENDING — NOT YET DEPLOYED.** The migration exists in tnp-backend
 * but has not been run against this DB. The /pricing report queries the
 * direct FK on `quotations.pricing_request_id` instead. This file is kept
 * so we can flip the queries back once migrations land — see
 * `app/(dashboard)/pricing/_queries.ts` JSDoc and the index.ts barrel.
 *
 * Source: tnp-backend Laravel migration
 *   2025_08_08_000001_create_quotation_pricing_requests_table.php
 *
 * For the Pricing report this is the **conversion bridge**:
 *   - PR is "converted" when at least one row exists in this table for it.
 *   - `allocatedAmount` is the per-PR slice of the quotation total —
 *     summing this gives "value that the priced PR pulled into a quote",
 *     which is the metric CEO actually cares about (vs. total quote value
 *     which double-counts when multiple PRs feed one quote).
 *   - `createdAt` here marks "when the PR became part of a quote" — use it
 *     for the conversion line in the volume-trend chart, NOT
 *     `quotations.createdAt` (a quote may bundle PRs from different months).
 *
 * No soft-delete — junction rows are hard-deleted when a quotation drops a PR.
 */

import {
  char,
  decimal,
  int,
  mysqlTable,
  timestamp,
} from "drizzle-orm/mysql-core";

export const quotationPricingRequests = mysqlTable(
  "quotation_pricing_requests",
  {
    id: char("id", { length: 36 }).primaryKey(),

    // Foreign keys
    quotationId: char("quotation_id", { length: 36 }).notNull(),
    pricingRequestId: char("pricing_request_id", { length: 36 }).notNull(),

    // Allocation metadata — how this PR contributes to the parent quotation
    sequenceOrder: int("sequence_order").default(1),
    allocatedAmount: decimal("allocated_amount", { precision: 12, scale: 2 }),
    allocatedQuantity: int("allocated_quantity"),

    // Audit (note: created_by is char(36) — UUID, matching the Pricing module
    // user FK convention, not the bigint user IDs used by master_customers)
    createdAt: timestamp("created_at"),
    updatedAt: timestamp("updated_at"),
    createdBy: char("created_by", { length: 36 }),
  },
);

export type QuotationPricingRequest =
  typeof quotationPricingRequests.$inferSelect;
