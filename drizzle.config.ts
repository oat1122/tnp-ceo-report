/**
 * Drizzle Kit configuration — pull-only.
 *
 * This config is used by `drizzle-kit pull` to introspect the existing
 * Laravel-managed database. We deliberately do NOT use `drizzle-kit
 * push`, `generate`, or `migrate` from this repo — schema ownership
 * stays with `tnp-backend` (Laravel migrations).
 *
 * See .claude/rules/db-access.md for the boundary rules.
 *
 * Allowed:
 *   npx drizzle-kit pull
 *
 * Forbidden (do not run, do not script in package.json):
 *   npx drizzle-kit push
 *   npx drizzle-kit generate
 *   npx drizzle-kit migrate
 *
 * NOTE: drizzle-kit pull (v0.31.10) currently hangs against this MySQL
 * instance at "check constraints fetching". Until the upstream fix lands,
 * the schema is HAND-WRITTEN under `src/lib/db/schema/<table>.ts`.
 * This config stays in place so we can retry pull after dependency bumps.
 */

import type { Config } from "drizzle-kit";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL is required to run drizzle-kit. Set it in .env.local " +
      "(see .env.example for the read-only user instructions).",
  );
}

export default {
  // Pull writes the introspected schema here. Today this file is a
  // hand-maintained barrel that re-exports `./schema/*.ts` — when pull
  // is fixed, decide whether to redirect output to a separate file.
  schema: "./src/lib/db/schema.ts",

  // `out` is required by the Config type but unused by `pull`. Pointing
  // at an unused folder makes accidental `generate` / `push` write
  // somewhere obvious (and gitignored) rather than the source tree.
  out: "./.drizzle-unused",

  dialect: "mysql",
  dbCredentials: {
    url: databaseUrl,
  },

  // Restrict introspection to the tables this service actually queries.
  // Pulling all 78 tables hangs on Windows + drizzle-kit 0.31.10. Add a
  // table here when a new report needs it; don't pull everything.
  //
  // Phase 1 (Sales Report — customer KPI focus):
  // Phase 2 (Pricing Report): added pricing_requests, master_status,
  //   quotation_pricing_requests
  tablesFilter: [
    "customer_details",
    "master_customers",
    "master_customer_groups",
    "master_business_types",
    "master_sub_roles",
    "user_sub_roles",
    "users",
    "relation_customer_users",
    "relation_user_roles",
    "quotations",
    "invoices",
    "notebooks",
    "notebook_histories",
    "recall_action_logs",
    "recall_daily_rollup",
    "pricing_requests",
    "master_status",
    // "quotation_pricing_requests" — pending Laravel migration; report uses
    // direct `quotations.pricing_request_id` FK until the junction lands.
  ],

  verbose: true,
  strict: true,
} satisfies Config;
