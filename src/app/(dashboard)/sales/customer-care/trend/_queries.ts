/**
 * Recall trend queries — read from `recall_daily_rollup`.
 * The rollup is written daily by /api/cron/recall-rollup.
 */

import "server-only";

import { and, eq, gte, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { recallDailyRollup } from "@/lib/db/schema";

import type { TrendFilter } from "./_schemas";

export type TrendPoint = {
  snapshotDate: string;
  overdue: number;
  inCriteria: number;
  recallsMade: number;
  total: number;
};

function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function getRecallTrend(
  filter: TrendFilter,
): Promise<TrendPoint[]> {
  const conditions = [
    gte(recallDailyRollup.snapshotDate, filter.from),
    lte(recallDailyRollup.snapshotDate, filter.to),
  ];
  if (filter.source !== "all") {
    conditions.push(eq(recallDailyRollup.source, filter.source));
  }

  const rows = await db
    .select({
      snapshotDate: recallDailyRollup.snapshotDate,
      overdue: sql<number>`SUM(${recallDailyRollup.overdueCount})`,
      inCriteria: sql<number>`SUM(${recallDailyRollup.inCriteriaCount})`,
      recallsMade: sql<number>`SUM(${recallDailyRollup.recallsMadeCount})`,
      total: sql<number>`SUM(${recallDailyRollup.totalCustomers})`,
    })
    .from(recallDailyRollup)
    .where(and(...conditions))
    .groupBy(recallDailyRollup.snapshotDate)
    .orderBy(recallDailyRollup.snapshotDate);

  return rows.map((r) => ({
    snapshotDate:
      r.snapshotDate instanceof Date
        ? toDateString(r.snapshotDate)
        : String(r.snapshotDate),
    overdue: Number(r.overdue ?? 0),
    inCriteria: Number(r.inCriteria ?? 0),
    recallsMade: Number(r.recallsMade ?? 0),
    total: Number(r.total ?? 0),
  }));
}

/** Latest snapshot summary + WoW comparison. */
export async function getTrendSummary(filter: TrendFilter) {
  const trend = await getRecallTrend(filter);
  if (trend.length === 0) {
    return null;
  }

  const latest = trend[trend.length - 1]!;
  // Find the point closest to 7 days before `latest` (or earliest available)
  const latestTime = new Date(latest.snapshotDate).getTime();
  const weekAgoTime = latestTime - 7 * 86400_000;
  const prior =
    [...trend].reverse().find((p) => {
      const t = new Date(p.snapshotDate).getTime();
      return t <= weekAgoTime;
    }) ?? trend[0]!;

  const delta = (current: number, previous: number) => {
    if (previous === 0) return current === 0 ? 0 : 1;
    return (current - previous) / previous;
  };

  return {
    latest,
    prior,
    deltaOverdue: delta(latest.overdue, prior.overdue),
    deltaInCriteria: delta(latest.inCriteria, prior.inCriteria),
    deltaRecallsMade: delta(latest.recallsMade, prior.recallsMade),
  };
}
