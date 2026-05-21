/**
 * Schema barrel — re-exports every table definition + types.
 *
 * Hand-written split files live next to this index. When Laravel migrates
 * a table this service queries:
 *   1. Update the matching `<table-name>.ts` file in this folder.
 *   2. Run `npm run typecheck` — broken queries surface as TS errors.
 *   3. Fix queries; commit schema + queries together.
 *
 * Why hand-written: drizzle-kit pull (v0.31.10) hangs on
 * `information_schema.CHECK_CONSTRAINTS` against this MySQL instance.
 * See db-access.md for the workaround status.
 */

export * from "./customer-details";
export * from "./master-customers";
export * from "./master-business-types";
export * from "./master-customer-groups";
export * from "./master-sub-roles";
export * from "./user-sub-roles";
export * from "./users";
export * from "./relation-customer-users";
export * from "./relation-user-roles";
export * from "./quotations";
export * from "./invoices";
export * from "./notebooks";
export * from "./notebook-histories";
export * from "./recall-action-logs";
export * from "./recall-daily-rollup";
export * from "./pricing-requests";
export * from "./master-status";
// `quotation-pricing-requests` is intentionally NOT exported — the junction
// table's migration (2025_08_08_000001) is still pending in this DB. The
// /pricing report links via `quotations.pricingRequestId` (direct FK)
// instead. Re-add this line once the migrations land and queries pivot.
// export * from "./quotation-pricing-requests";
