/**
 * POST /api/cron/recall-rollup
 *
 * Computes the daily recall rollup and UPSERTs into `recall_daily_rollup`.
 * Triggered by an external cron at midnight Asia/Bangkok (or any time —
 * the job is idempotent thanks to ON DUPLICATE KEY UPDATE).
 *
 * Auth: header `Authorization: Bearer <CRON_SECRET>`. The secret is
 * shared between the cron service and this app via env.
 *
 * Body (optional JSON): `{ "date": "YYYY-MM-DD" }` — runs the rollup
 * for that date instead of today. Useful for backfilling.
 *
 * Storage: ~50 rows/day (sources × active sales users). Tiny.
 *
 * See:
 *   - .claude/rules/db-access.md (write-user exception for this table)
 *   - .claude/rules/server-first.md (Route Handler conventions)
 */

import "server-only";

import { and, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import {
  customerDetails,
  masterCustomerGroups,
  masterCustomers,
  recallActionLogs,
  recallDailyRollup,
  users,
} from "@/lib/db/schema";
import { getDbWrite } from "@/lib/db/write";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RollupRow = {
  source: "sales" | "telesales" | "online" | "office";
  manageBy: number;
  totalCustomers: number;
  overdueCount: number;
  inCriteriaCount: number;
  recallsMadeCount: number;
};

function todayInBangkok(): string {
  // YYYY-MM-DD in Asia/Bangkok (UTC+7), without pulling in a TZ lib —
  // good enough for a date-only field.
  const now = new Date();
  const bkk = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = bkk.getUTCFullYear();
  const m = String(bkk.getUTCMonth() + 1).padStart(2, "0");
  const d = String(bkk.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isValidDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

async function computeRollup(snapshotDate: string): Promise<RollupRow[]> {
  // Day window in MySQL DATETIME for recall_action_logs.created_at.
  const dayStart = `${snapshotDate} 00:00:00`;
  const dayEnd = `${snapshotDate} 23:59:59`;

  // Query A: customer state per (source, manage_by).
  //   total / overdue / in_criteria — all from current customer state.
  const stateRows = await db
    .select({
      source: masterCustomers.cusSource,
      manageBy: masterCustomers.cusManageBy,
      totalCustomers: sql<number>`COUNT(*)`,
      overdueCount: sql<number>`SUM(CASE WHEN ${customerDetails.cdLastDatetime} <  NOW() THEN 1 ELSE 0 END)`,
      inCriteriaCount: sql<number>`SUM(CASE WHEN ${customerDetails.cdLastDatetime} >= NOW() THEN 1 ELSE 0 END)`,
    })
    .from(masterCustomers)
    .innerJoin(
      customerDetails,
      eq(masterCustomers.cusId, customerDetails.cdCusId),
    )
    .innerJoin(
      masterCustomerGroups,
      eq(masterCustomers.cusMcgId, masterCustomerGroups.mcgId),
    )
    .innerJoin(users, eq(masterCustomers.cusManageBy, users.userId))
    .where(
      and(
        eq(masterCustomers.cusIsUse, true),
        eq(customerDetails.cdIsUse, true),
        eq(users.userIsEnable, true),
        isNotNull(masterCustomers.cusManageBy),
        isNotNull(masterCustomers.cusSource),
      ),
    )
    .groupBy(masterCustomers.cusSource, masterCustomers.cusManageBy);

  // Query B: recall action counts per (source, actor user_id) for the day.
  //   Authoritative source for "recalls made". JOIN to master_customers
  //   gives us the customer's source dimension.
  const actionRows = await db
    .select({
      source: masterCustomers.cusSource,
      userId: recallActionLogs.userId,
      made: sql<number>`COUNT(*)`,
    })
    .from(recallActionLogs)
    .innerJoin(
      masterCustomers,
      eq(recallActionLogs.customerId, masterCustomers.cusId),
    )
    .where(
      and(
        gte(recallActionLogs.createdAt, sql`${dayStart}`),
        lte(recallActionLogs.createdAt, sql`${dayEnd}`),
        eq(masterCustomers.cusIsUse, true),
        isNotNull(masterCustomers.cusSource),
      ),
    )
    .groupBy(masterCustomers.cusSource, recallActionLogs.userId);

  // Merge by composite key "source|userId".
  const key = (s: string | null, u: number | null) => `${s ?? ""}|${u ?? 0}`;
  const map = new Map<string, RollupRow>();

  for (const r of stateRows) {
    if (r.source === null || r.manageBy === null) continue;
    map.set(key(r.source, Number(r.manageBy)), {
      source: r.source as RollupRow["source"],
      manageBy: Number(r.manageBy),
      totalCustomers: Number(r.totalCustomers ?? 0),
      overdueCount: Number(r.overdueCount ?? 0),
      inCriteriaCount: Number(r.inCriteriaCount ?? 0),
      recallsMadeCount: 0,
    });
  }

  for (const r of actionRows) {
    if (r.source === null) continue;
    const userId = Number(r.userId);
    const k = key(r.source, userId);
    const existing = map.get(k);
    if (existing) {
      existing.recallsMadeCount = Number(r.made ?? 0);
    } else {
      // Sales did recalls today but is no longer the current assignee for
      // any customer of this source. Still count the actions.
      map.set(k, {
        source: r.source as RollupRow["source"],
        manageBy: userId,
        totalCustomers: 0,
        overdueCount: 0,
        inCriteriaCount: 0,
        recallsMadeCount: Number(r.made ?? 0),
      });
    }
  }

  return Array.from(map.values());
}

async function upsertRollup(
  snapshotDate: string,
  rows: RollupRow[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const dbWrite = getDbWrite();

  const dateValue = new Date(`${snapshotDate}T00:00:00`);
  const values = rows.map((r) => ({
    snapshotDate: dateValue,
    source: r.source,
    manageBy: r.manageBy,
    totalCustomers: r.totalCustomers,
    overdueCount: r.overdueCount,
    inCriteriaCount: r.inCriteriaCount,
    recallsMadeCount: r.recallsMadeCount,
  }));

  // INSERT ... ON DUPLICATE KEY UPDATE — idempotent re-runs.
  await dbWrite
    .insert(recallDailyRollup)
    .values(values)
    .onDuplicateKeyUpdate({
      set: {
        totalCustomers: sql`VALUES(total_customers)`,
        overdueCount: sql`VALUES(overdue_count)`,
        inCriteriaCount: sql`VALUES(in_criteria_count)`,
        recallsMadeCount: sql`VALUES(recalls_made_count)`,
      },
    });

  return values.length;
}

function unauthorized(): NextResponse {
  return NextResponse.json(
    { success: false, error: "unauthorized" },
    { status: 401 },
  );
}

/**
 * Date override is read from (in priority order):
 *   1. ?date=YYYY-MM-DD in the URL — works for GET and POST
 *   2. JSON body { "date": "YYYY-MM-DD" } — POST only
 * If neither is supplied, defaults to today (Bangkok).
 */
async function resolveDateOverride(
  request: Request,
): Promise<{ date: string | null; invalid?: true }> {
  const urlDate = new URL(request.url).searchParams.get("date");
  if (urlDate) {
    return isValidDate(urlDate)
      ? { date: urlDate }
      : { date: null, invalid: true };
  }
  if (request.method === "POST") {
    const body = (await request.json().catch(() => null)) as {
      date?: string;
    } | null;
    if (body?.date) {
      return isValidDate(body.date)
        ? { date: body.date }
        : { date: null, invalid: true };
    }
  }
  return { date: null };
}

async function handle(request: Request): Promise<NextResponse> {
  const auth = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.CRON_SECRET}`;
  if (!env.CRON_SECRET || auth !== expected) {
    return unauthorized();
  }

  const override = await resolveDateOverride(request);
  if (override.invalid) {
    return NextResponse.json(
      { success: false, error: "invalid date" },
      { status: 400 },
    );
  }
  const snapshotDate = override.date ?? todayInBangkok();

  const t0 = Date.now();
  try {
    const rows = await computeRollup(snapshotDate);
    const written = await upsertRollup(snapshotDate, rows);
    return NextResponse.json({
      success: true,
      snapshotDate,
      rowsWritten: written,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { success: false, snapshotDate, error: message },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return handle(request);
}

export async function GET(request: Request) {
  return handle(request);
}
