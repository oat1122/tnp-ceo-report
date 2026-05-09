/**
 * By-period queries — combine live "today" stats (from the same
 * computation as /sales/customer-care) with rollup-based stats for
 * yesterday and last month.
 *
 * For "yesterday" and "last month":
 *   - Total/Waiting/InCriteria  → point-in-time (rollup row at snapshot date)
 *   - Made                       → SUM(recalls_made_count) across the range
 *
 * Sales user master list comes from today's live query — sales who left
 * the team and are absent today are not shown even if they have rollup
 * rows. (Acceptable for a "current team" view.)
 */

import "server-only";

import { and, eq, gte, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { recallDailyRollup } from "@/lib/db/schema";
import { isoToLocalDate } from "@/lib/dates";

import {
  getRecallStatsByUser,
  type RecallByUserRow,
} from "../_queries";
import type { RecallFilter } from "../_schemas";

import {
  lastMonthPeriod,
  periodToDateRange,
  todayPeriod,
  yesterdayPeriod,
  type Period,
} from "../_periods";
import type { ByPeriodFilter } from "./_schemas";

export type Bucket = {
  total: number;
  waiting: number;
  inCriteria: number;
  made: number;
};

const ZERO_BUCKET: Bucket = { total: 0, waiting: 0, inCriteria: 0, made: 0 };

export type ByPeriodRow = {
  userId: number;
  fullName: string;
  username: string;
  today: Bucket;
  yesterday: Bucket;
  lastMonth: Bucket;
};

export type ByPeriodResult = {
  rows: ByPeriodRow[];
  periods: { today: Period; yesterday: Period; lastMonth: Period };
};

/** Rollup snapshot at a single date — keyed by manage_by. */
async function getRollupAtDate(
  snapshotIso: string,
  source: ByPeriodFilter["source"],
): Promise<Map<number, Bucket>> {
  const conditions = [
    eq(recallDailyRollup.snapshotDate, isoToLocalDate(snapshotIso)),
  ];
  if (source !== "all") {
    conditions.push(eq(recallDailyRollup.source, source));
  }

  const rows = await db
    .select({
      manageBy: recallDailyRollup.manageBy,
      total: sql<number>`SUM(${recallDailyRollup.totalCustomers})`,
      waiting: sql<number>`SUM(${recallDailyRollup.overdueCount})`,
      inCriteria: sql<number>`SUM(${recallDailyRollup.inCriteriaCount})`,
      made: sql<number>`SUM(${recallDailyRollup.recallsMadeCount})`,
    })
    .from(recallDailyRollup)
    .where(and(...conditions))
    .groupBy(recallDailyRollup.manageBy);

  const map = new Map<number, Bucket>();
  for (const r of rows) {
    map.set(Number(r.manageBy), {
      total: Number(r.total ?? 0),
      waiting: Number(r.waiting ?? 0),
      inCriteria: Number(r.inCriteria ?? 0),
      made: Number(r.made ?? 0),
    });
  }
  return map;
}

/** SUM of recalls_made_count across a range, keyed by manage_by. */
async function getRollupMadeSumInRange(
  fromIso: string,
  toIso: string,
  source: ByPeriodFilter["source"],
): Promise<Map<number, number>> {
  const conditions = [
    gte(recallDailyRollup.snapshotDate, isoToLocalDate(fromIso)),
    lte(recallDailyRollup.snapshotDate, isoToLocalDate(toIso)),
  ];
  if (source !== "all") {
    conditions.push(eq(recallDailyRollup.source, source));
  }

  const rows = await db
    .select({
      manageBy: recallDailyRollup.manageBy,
      made: sql<number>`SUM(${recallDailyRollup.recallsMadeCount})`,
    })
    .from(recallDailyRollup)
    .where(and(...conditions))
    .groupBy(recallDailyRollup.manageBy);

  const map = new Map<number, number>();
  for (const r of rows) {
    map.set(Number(r.manageBy), Number(r.made ?? 0));
  }
  return map;
}

/** Rollup point-in-time at `snapshotIso` AND made sum across [from, to]. */
async function getRollupForRange(
  period: Period,
  source: ByPeriodFilter["source"],
): Promise<Map<number, Bucket>> {
  const [pit, madeSum] = await Promise.all([
    getRollupAtDate(period.snapshotIso, source),
    getRollupMadeSumInRange(period.fromIso, period.toIso, source),
  ]);

  // Merge: T/W/I from pit, Made from sum
  const map = new Map<number, Bucket>();
  for (const [uid, b] of pit) {
    map.set(uid, { ...b, made: madeSum.get(uid) ?? 0 });
  }
  // Users who had recalls but no PIT row (edge case) — still surface them
  for (const [uid, made] of madeSum) {
    if (!map.has(uid)) {
      map.set(uid, { ...ZERO_BUCKET, made });
    }
  }
  return map;
}

export async function getByPeriodStats(
  filter: ByPeriodFilter,
): Promise<ByPeriodResult> {
  const periods = {
    today: todayPeriod(),
    yesterday: yesterdayPeriod(),
    lastMonth: lastMonthPeriod(),
  };

  const todayRange = periodToDateRange(periods.today);
  const todayLiveFilter: RecallFilter = {
    from: todayRange.from,
    to: todayRange.to,
    source: filter.source,
  };

  const [todayLive, yesterdayMap, lastMonthMap] = await Promise.all([
    getRecallStatsByUser(todayLiveFilter),
    getRollupForRange(periods.yesterday, filter.source),
    getRollupForRange(periods.lastMonth, filter.source),
  ]);

  const rows: ByPeriodRow[] = todayLive.map((u: RecallByUserRow) => ({
    userId: u.userId,
    fullName: u.fullName,
    username: u.username,
    today: {
      total: u.totalCustomers,
      waiting: u.waitingCount,
      inCriteria: u.inCriteriaCount,
      made: u.recallsMadeCount,
    },
    yesterday: yesterdayMap.get(u.userId) ?? ZERO_BUCKET,
    lastMonth: lastMonthMap.get(u.userId) ?? ZERO_BUCKET,
  }));

  // Sort by today's waiting count desc — biggest pain first
  rows.sort((a, b) => b.today.waiting - a.today.waiting);

  return { rows, periods };
}
