/**
 * Compare-chart queries.
 *
 * - `getActiveSalesUsers`     → dropdown options (users that currently
 *                               manage at least one active customer)
 * - `getRecallStatsForUser`   → single (user, range) → 4 metrics bucket
 * - `getCompareSlotResults`   → fan-out N slots in parallel
 *
 * Filters mirror /sales/customer-care `getRecallStatsByUser`:
 *   - master_customers.cus_is_use     = true
 *   - customer_details.cd_is_use      = true
 *   - users.user_is_enable            = true
 *   - cus_manage_by IS NOT NULL (and = filter user)
 *   - source filter optional
 */

import "server-only";

import { and, asc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  customerDetails,
  masterCustomerGroups,
  masterCustomers,
  recallActionLogs,
  users,
} from "@/lib/db/schema";

import type { RecallSource } from "../customer-care/_schemas";

import type { CompareSlot } from "./_schemas";

export type SalesUserOption = {
  userId: number;
  username: string;
  fullName: string;
};

export type SlotBucket = {
  total: number;
  waiting: number;
  inCriteria: number;
  made: number;
  /** Customers this user created within [from, to] — cus_created_by + cus_created_date */
  created: number;
};

export type SlotResult = {
  userId: number;
  fullName: string;
  from: Date;
  to: Date;
  bucket: SlotBucket;
};

const ZERO: SlotBucket = {
  total: 0,
  waiting: 0,
  inCriteria: 0,
  made: 0,
  created: 0,
};

/** All sales users that currently manage at least one active customer. */
export async function getActiveSalesUsers(): Promise<SalesUserOption[]> {
  const rows = await db
    .selectDistinct({
      userId: users.userId,
      username: users.username,
      firstname: users.userFirstname,
      lastname: users.userLastname,
      nickname: users.userNickname,
    })
    .from(users)
    .innerJoin(masterCustomers, eq(masterCustomers.cusManageBy, users.userId))
    .where(
      and(
        eq(users.userIsEnable, true),
        eq(masterCustomers.cusIsUse, true),
        isNotNull(masterCustomers.cusManageBy),
      ),
    )
    .orderBy(asc(users.userFirstname), asc(users.userLastname));

  return rows.map((r) => {
    const fn = [r.firstname, r.lastname].filter(Boolean).join(" ").trim();
    const fullName = r.nickname ? `${fn} (${r.nickname})` : fn || r.username;
    return {
      userId: Number(r.userId),
      username: r.username,
      fullName,
    };
  });
}

/** State (total/waiting/inCriteria) for a single user. */
async function getStateForUser(
  userId: number,
  source: RecallSource,
): Promise<{ total: number; waiting: number; inCriteria: number }> {
  const conditions = [
    eq(masterCustomers.cusIsUse, true),
    eq(customerDetails.cdIsUse, true),
    eq(users.userIsEnable, true),
    eq(masterCustomers.cusManageBy, userId),
  ];
  if (source !== "all") {
    conditions.push(eq(masterCustomers.cusSource, source));
  }

  const [row] = await db
    .select({
      total: sql<number>`COUNT(*)`,
      waiting: sql<number>`SUM(CASE WHEN ${customerDetails.cdLastDatetime} <  NOW() THEN 1 ELSE 0 END)`,
      inCriteria: sql<number>`SUM(CASE WHEN ${customerDetails.cdLastDatetime} >= NOW() THEN 1 ELSE 0 END)`,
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
    .where(and(...conditions));

  return {
    total: Number(row?.total ?? 0),
    waiting: Number(row?.waiting ?? 0),
    inCriteria: Number(row?.inCriteria ?? 0),
  };
}

/** Customers this user created within [from, to]. */
async function getCreatedForUser(
  userId: number,
  from: Date,
  to: Date,
  source: RecallSource,
): Promise<number> {
  const conditions = [
    eq(masterCustomers.cusCreatedBy, userId),
    gte(masterCustomers.cusCreatedDate, from),
    lte(masterCustomers.cusCreatedDate, to),
    eq(masterCustomers.cusIsUse, true),
  ];
  if (source !== "all") {
    conditions.push(eq(masterCustomers.cusSource, source));
  }

  const [row] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(masterCustomers)
    .where(and(...conditions));
  return Number(row?.n ?? 0);
}

/** recall_action_logs count for (user, range) — optionally constrained
 *  by source via JOIN to master_customers. */
async function getMadeForUser(
  userId: number,
  from: Date,
  to: Date,
  source: RecallSource,
): Promise<number> {
  if (source !== "all") {
    const [row] = await db
      .select({ n: sql<number>`COUNT(*)` })
      .from(recallActionLogs)
      .innerJoin(
        masterCustomers,
        eq(recallActionLogs.customerId, masterCustomers.cusId),
      )
      .where(
        and(
          eq(recallActionLogs.userId, userId),
          gte(recallActionLogs.createdAt, from),
          lte(recallActionLogs.createdAt, to),
          eq(masterCustomers.cusSource, source),
          eq(masterCustomers.cusIsUse, true),
        ),
      );
    return Number(row?.n ?? 0);
  }

  const [row] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(recallActionLogs)
    .where(
      and(
        eq(recallActionLogs.userId, userId),
        gte(recallActionLogs.createdAt, from),
        lte(recallActionLogs.createdAt, to),
      ),
    );
  return Number(row?.n ?? 0);
}

export async function getRecallStatsForUser(
  userId: number,
  from: Date,
  to: Date,
  source: RecallSource,
): Promise<SlotBucket> {
  const [state, made, created] = await Promise.all([
    getStateForUser(userId, source),
    getMadeForUser(userId, from, to, source),
    getCreatedForUser(userId, from, to, source),
  ]);
  return { ...state, made, created };
}

/** Resolve N slots in parallel. Names come from the active-users list. */
export async function getCompareSlotResults(
  slots: CompareSlot[],
  source: RecallSource,
): Promise<SlotResult[]> {
  if (slots.length === 0) return [];

  const usersList = await getActiveSalesUsers();
  const nameMap = new Map<number, string>(
    usersList.map((u) => [u.userId, u.fullName]),
  );

  const buckets = await Promise.all(
    slots.map((s) =>
      getRecallStatsForUser(s.userId, s.from, s.to, source).catch(() => ZERO),
    ),
  );

  return slots.map((s, i) => ({
    userId: s.userId,
    fullName: nameMap.get(s.userId) ?? `User #${s.userId}`,
    from: s.from,
    to: s.to,
    bucket: buckets[i] ?? ZERO,
  }));
}
