/**
 * Bangkok-time period helpers (today / yesterday / last month).
 *
 * Date-only ("YYYY-MM-DD") math — the rollup table stores dates, not
 * datetimes. `periodToDateRange` converts back to local Date instances
 * for queries that filter against TIMESTAMP columns
 * (e.g. recall_action_logs.created_at).
 */

import { bkkNow, toIsoDate } from "@/lib/dates";

export type Period = {
  /** Display label */
  label: string;
  /** Start of period (inclusive) — for "Made" range queries */
  fromIso: string;
  /** End of period (inclusive) — for "Made" range queries */
  toIso: string;
  /** Snapshot date used for point-in-time T/W/I lookups (rollup row) */
  snapshotIso: string;
};

export function todayPeriod(): Period {
  const today = toIsoDate(bkkNow());
  return {
    label: "วันนี้",
    fromIso: today,
    toIso: today,
    snapshotIso: today,
  };
}

export function yesterdayPeriod(): Period {
  const now = bkkNow();
  now.setUTCDate(now.getUTCDate() - 1);
  const y = toIsoDate(now);
  return {
    label: "เมื่อวาน",
    fromIso: y,
    toIso: y,
    snapshotIso: y,
  };
}

export function lastMonthPeriod(): Period {
  const now = bkkNow();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-11; current month
  // Last day of previous month: day 0 of current month
  const lastDay = new Date(Date.UTC(year, month, 0));
  // First day of previous month
  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const monthName = new Intl.DateTimeFormat("th-TH", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(firstDay);
  return {
    label: `เดือนที่แล้ว (${monthName})`,
    fromIso: toIsoDate(firstDay),
    toIso: toIsoDate(lastDay),
    snapshotIso: toIsoDate(lastDay),
  };
}

/** Date-range string → Date pair (Bangkok midnight ↔ end-of-day). */
export function periodToDateRange(p: Period): { from: Date; to: Date } {
  return {
    from: new Date(`${p.fromIso}T00:00:00`),
    to: new Date(`${p.toIso}T23:59:59`),
  };
}
