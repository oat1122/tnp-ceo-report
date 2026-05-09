#!/usr/bin/env node
// @ts-check
/**
 * Backfill the recall_daily_rollup table by hitting the cron Route Handler
 * once per date. Reads CRON_SECRET from .env.local and walks back N days
 * (default 35 — covers yesterday + the entire previous month).
 *
 * Usage:
 *   npm run rollup:backfill                   # last 35 days
 *   npm run rollup:backfill -- 7              # last 7 days
 *   npm run rollup:backfill -- 35 http://localhost:3001
 *
 * Caveat (documented in db-access.md): backfilling past dates uses
 * MySQL NOW() for waiting/in_criteria — so those numbers reflect
 * CURRENT state, not the state on that day. Only `recalls_made_count`
 * is historically accurate (it filters by cd_updated_date BETWEEN
 * the day's range). Useful for UI smoke-testing; not for forensic accuracy.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");

// ─── args ──────────────────────────────────────────────────────────────
const days = Number(process.argv[2] ?? 35);
const baseUrl = process.argv[3] ?? "http://localhost:3001";
if (!Number.isInteger(days) || days < 1 || days > 400) {
  console.error(`Invalid days: ${process.argv[2]}. Pass an integer 1–400.`);
  process.exit(1);
}

// ─── load .env.local ───────────────────────────────────────────────────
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

// Next.js env precedence: .env.local > .env.<NODE_ENV> > .env
// Process env still wins over file env.
const nodeEnv = process.env.NODE_ENV ?? "development";
const fileEnv = {
  ...loadEnvFile(resolve(projectRoot, ".env")),
  ...loadEnvFile(resolve(projectRoot, `.env.${nodeEnv}`)),
  ...loadEnvFile(resolve(projectRoot, ".env.local")),
};
const SECRET = process.env.CRON_SECRET || fileEnv.CRON_SECRET;
if (!SECRET) {
  console.error(
    "CRON_SECRET not found in env, .env.local, .env.development, or .env. " +
      "Run `npm run gen:cron-secret` and append the line to one of those files.",
  );
  process.exit(1);
}

// ─── date helpers (Bangkok-local YYYY-MM-DD) ───────────────────────────
function bkkNow() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000);
}
function isoDate(d) {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Build descending list: yesterday, day-before, ... back N days
const targets = [];
for (let i = 1; i <= days; i++) {
  const d = bkkNow();
  d.setUTCDate(d.getUTCDate() - i);
  targets.push(isoDate(d));
}

// ─── run ───────────────────────────────────────────────────────────────
console.log(
  `Backfilling ${targets.length} date(s) via ${baseUrl}/api/cron/recall-rollup`,
);
console.log(`Range: ${targets[targets.length - 1]} → ${targets[0]}\n`);

let ok = 0;
let fail = 0;
for (const date of targets) {
  const t0 = Date.now();
  let line = `  ${date}  `;
  try {
    const res = await fetch(`${baseUrl}/api/cron/recall-rollup?date=${date}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SECRET}` },
      redirect: "manual",
    });
    if (res.status >= 300 && res.status < 400) {
      fail++;
      console.log(
        `${line}❌ ${res.status} → ${res.headers.get("location") ?? "(no location)"}`,
      );
      continue;
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* non-JSON body */
    }
    if (!res.ok || !json?.success) {
      fail++;
      const detail =
        json?.error ?? (text ? text.slice(0, 120).replace(/\s+/g, " ") : "(empty)");
      console.log(`${line}❌ ${res.status}  ${detail}`);
      continue;
    }
    ok++;
    const ms = Date.now() - t0;
    console.log(
      `${line}✅ wrote ${String(json.rowsWritten).padStart(3)} rows  (${ms}ms)`,
    );
  } catch (err) {
    fail++;
    console.log(`${line}❌ ${err instanceof Error ? err.message : err}`);
  }
}

console.log(`\nDone. ${ok} ok, ${fail} failed.`);
process.exit(fail > 0 ? 1 : 0);
