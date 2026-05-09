/**
 * Recall stats by sales user.
 *
 *   waiting_count       = cd_last_datetime <  NOW()  (overdue / รอกด recall)
 *   in_criteria_count   = cd_last_datetime >= NOW()  (อยู่ในเกณฑ์)
 *   recalls_made_count  = COUNT(recall_action_logs) by user_id in [from, to]
 *
 * Two queries, merged in JS:
 *   A. customer state per user — master_customers ▷ customer_details
 *      ▷ master_customer_groups ▷ users (group by user)
 *   B. recall events per user — recall_action_logs (group by user_id)
 *      with optional source filter via JOIN to master_customers.
 *
 * Active-row filters (state query):
 *   master_customers.cus_is_use   = true
 *   customer_details.cd_is_use    = true
 *   users.user_is_enable          = true
 */

import "server-only";

import { and, eq, gte, isNotNull, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  customerDetails,
  masterCustomerGroups,
  masterCustomers,
  recallActionLogs,
  users,
} from "@/lib/db/schema";

import type { RecallFilter } from "./_schemas";

export type RecallByUserRow = {
  userId: number;
  username: string;
  fullName: string;
  totalCustomers: number;
  waitingCount: number;
  inCriteriaCount: number;
  recallsMadeCount: number;
};

async function getCustomerStateByUser(filter: RecallFilter) {
  const { source } = filter;

  const totalExpr = sql<number>`COUNT(*)`;
  const waitingExpr = sql<number>`SUM(CASE WHEN ${customerDetails.cdLastDatetime} <  NOW() THEN 1 ELSE 0 END)`;
  const inCriteriaExpr = sql<number>`SUM(CASE WHEN ${customerDetails.cdLastDatetime} >= NOW() THEN 1 ELSE 0 END)`;

  const conditions = [
    eq(masterCustomers.cusIsUse, true),
    eq(customerDetails.cdIsUse, true),
    eq(users.userIsEnable, true),
    isNotNull(masterCustomers.cusManageBy),
  ];
  if (source !== "all") {
    conditions.push(eq(masterCustomers.cusSource, source));
  }

  return db
    .select({
      userId: users.userId,
      username: users.username,
      firstname: users.userFirstname,
      lastname: users.userLastname,
      nickname: users.userNickname,
      totalCustomers: totalExpr,
      waitingCount: waitingExpr,
      inCriteriaCount: inCriteriaExpr,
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
    .where(and(...conditions))
    .groupBy(
      users.userId,
      users.username,
      users.userFirstname,
      users.userLastname,
      users.userNickname,
    )
    .having(sql`COUNT(*) > 0`);
}

/** COUNT(recall_action_logs) per user_id in date range. */
async function getRecallActionCountByUser(
  filter: RecallFilter,
): Promise<Map<number, number>> {
  const { from, to, source } = filter;

  const conditions = [
    gte(recallActionLogs.createdAt, from),
    lte(recallActionLogs.createdAt, to),
  ];

  // Source filter requires JOIN to master_customers via customer_id.
  // Skip the JOIN when source = 'all' for speed.
  if (source !== "all") {
    const rows = await db
      .select({
        userId: recallActionLogs.userId,
        count: sql<number>`COUNT(*)`,
      })
      .from(recallActionLogs)
      .innerJoin(
        masterCustomers,
        eq(recallActionLogs.customerId, masterCustomers.cusId),
      )
      .where(
        and(
          ...conditions,
          eq(masterCustomers.cusSource, source),
          eq(masterCustomers.cusIsUse, true),
        ),
      )
      .groupBy(recallActionLogs.userId);

    return new Map(rows.map((r) => [Number(r.userId), Number(r.count ?? 0)]));
  }

  const rows = await db
    .select({
      userId: recallActionLogs.userId,
      count: sql<number>`COUNT(*)`,
    })
    .from(recallActionLogs)
    .where(and(...conditions))
    .groupBy(recallActionLogs.userId);

  return new Map(rows.map((r) => [Number(r.userId), Number(r.count ?? 0)]));
}

export async function getRecallStatsByUser(
  filter: RecallFilter,
): Promise<RecallByUserRow[]> {
  const [stateRows, actionMap] = await Promise.all([
    getCustomerStateByUser(filter),
    getRecallActionCountByUser(filter),
  ]);

  const merged: RecallByUserRow[] = stateRows.map((r) => {
    const fullName = [r.firstname, r.lastname].filter(Boolean).join(" ").trim();
    const withNick = r.nickname
      ? `${fullName} (${r.nickname})`
      : fullName || "—";
    const userId = Number(r.userId);
    return {
      userId,
      username: r.username,
      fullName: withNick,
      totalCustomers: Number(r.totalCustomers ?? 0),
      waitingCount: Number(r.waitingCount ?? 0),
      inCriteriaCount: Number(r.inCriteriaCount ?? 0),
      recallsMadeCount: actionMap.get(userId) ?? 0,
    };
  });

  // Sort by recalls made desc — most-active sales first
  merged.sort((a, b) => b.recallsMadeCount - a.recallsMadeCount);
  return merged;
}

/** Aggregate totals across all sales users (top of page summary). */
export async function getRecallSummary(filter: RecallFilter) {
  const rows = await getRecallStatsByUser(filter);
  const totals = rows.reduce(
    (acc, r) => {
      acc.totalCustomers += r.totalCustomers;
      acc.waitingCount += r.waitingCount;
      acc.inCriteriaCount += r.inCriteriaCount;
      acc.recallsMadeCount += r.recallsMadeCount;
      return acc;
    },
    {
      totalCustomers: 0,
      waitingCount: 0,
      inCriteriaCount: 0,
      recallsMadeCount: 0,
      salesUserCount: rows.length,
    },
  );
  return totals;
}

