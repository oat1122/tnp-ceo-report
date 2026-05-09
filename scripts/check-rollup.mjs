#!/usr/bin/env node
// @ts-check
/**
 * Diagnostic — direct MySQL connection (bypasses dev server + cron route).
 * Prints what's actually in `recall_daily_rollup` so we can see if the
 * cron is writing the right snapshot_dates.
 *
 * Usage:
 *   npm run rollup:check
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import mysql from "mysql2/promise";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[m[1]] = val;
  }
  return out;
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const fileEnv = {
  ...loadEnvFile(resolve(projectRoot, ".env")),
  ...loadEnvFile(resolve(projectRoot, `.env.${nodeEnv}`)),
  ...loadEnvFile(resolve(projectRoot, ".env.local")),
};
const DATABASE_URL = process.env.DATABASE_URL || fileEnv.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not found in env, .env.local, or .env");
  process.exit(1);
}

const conn = await mysql.createConnection(DATABASE_URL);

async function dump(title, sql, params = []) {
  console.log(`\n— ${title}`);
  const [rows] = await conn.query(sql, params);
  if (!Array.isArray(rows) || rows.length === 0) {
    console.log("  (no rows)");
    return;
  }
  console.table(rows);
}

try {
  await dump(
    "1. snapshot_dates ที่มีใน recall_daily_rollup (10 วันล่าสุด)",
    `SELECT
        snapshot_date,
        COUNT(*)                  AS rows_for_date,
        SUM(total_customers)      AS sum_total,
        SUM(overdue_count)        AS sum_wait,
        SUM(in_criteria_count)    AS sum_in_criteria,
        SUM(recalls_made_count)   AS sum_made
     FROM recall_daily_rollup
     GROUP BY snapshot_date
     ORDER BY snapshot_date DESC
     LIMIT 10`,
  );

  await dump(
    "2. recall_action_logs — ที่มาของ recalls_made_count",
    `SELECT
        DATE(created_at) AS day,
        COUNT(*)         AS recalls_made
     FROM recall_action_logs
     WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 35 DAY)
     GROUP BY DATE(created_at)
     ORDER BY day DESC
     LIMIT 35`,
  );

  await dump(
    "3. ลูกค้าที่มี cd_updated_date ในเดือนนี้ (เช็คว่ามี activity ใดๆ)",
    `SELECT
        COUNT(*) AS active_customers_today,
        SUM(CASE WHEN cd_last_datetime <  NOW() THEN 1 ELSE 0 END) AS waiting_now,
        SUM(CASE WHEN cd_last_datetime >= NOW() THEN 1 ELSE 0 END) AS in_criteria_now
     FROM customer_details cd
     JOIN master_customers mc ON mc.cus_id = cd.cd_cus_id
     WHERE cd.cd_is_use = 1 AND mc.cus_is_use = 1`,
  );
} finally {
  await conn.end();
}
