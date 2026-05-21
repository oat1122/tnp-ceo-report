/**
 * Notebook report — Drizzle queries.
 *
 * Question answered: "How active is the sales team in the CRM, and how
 * are queued leads moving through claimed → converted?"
 *
 * Filters (consistent across queries):
 *   - notebook_histories.action IN ('created','updated')   — exclude noise
 *   - notebooks.nb_entry_type != 'personal_activity'       — exclude private notes
 *   - notebooks.nb_workflow = filter.workflow              — when not 'all'
 *   - users.user_is_enable = true                          — when JOINing for actor names
 *
 * Notes:
 *   - `notebooks.nb_manage_by` is `int(11)` while `users.user_id` is
 *     `bigint unsigned` — Drizzle's `eq` on these is fine because both map
 *     to JS `number`.
 *   - For lead funnel KPIs, `nb_claimed_at` and `nb_converted_at` are the
 *     events that fall inside [from, to].
 */

import "server-only";

import { and, eq, gte, isNotNull, lte, ne, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  notebookHistories,
  notebooks,
  users,
} from "@/lib/db/schema";

import type { NotebookFilter } from "./_schemas";

// ─── KPIs ──────────────────────────────────────────────────────────────

export type NotebookKpis = {
  activities: number;
  activeUsers: number;
  leadsClaimed: number;
  leadsConverted: number;
  conversionRate: number; // converted / claimed in same window
};

export async function getNotebookKpis(
  filter: NotebookFilter,
): Promise<NotebookKpis> {
  const { from, to, workflow } = filter;

  // 1+2. Activity volume + distinct actors — joined to notebooks for
  //      entry_type/workflow filters.
  const activityConditions = [
    sql`${notebookHistories.action} IN ('created', 'updated')`,
    gte(notebookHistories.createdAt, from),
    lte(notebookHistories.createdAt, to),
    ne(notebooks.nbEntryType, "personal_activity"),
  ];
  if (workflow !== "all") {
    activityConditions.push(eq(notebooks.nbWorkflow, workflow));
  }

  const [activityRow] = await db
    .select({
      activities: sql<number>`COUNT(*)`,
      activeUsers: sql<number>`COUNT(DISTINCT ${notebookHistories.actionBy})`,
    })
    .from(notebookHistories)
    .innerJoin(notebooks, eq(notebookHistories.notebookId, notebooks.id))
    .where(and(...activityConditions));

  // 3. Leads claimed in window
  const claimedConditions = [
    isNotNull(notebooks.nbClaimedAt),
    gte(notebooks.nbClaimedAt, from),
    lte(notebooks.nbClaimedAt, to),
    eq(notebooks.nbWorkflow, "lead_queue"),
  ];
  const [claimedRow] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(notebooks)
    .where(and(...claimedConditions));

  // 4. Leads converted in window
  const convertedConditions = [
    isNotNull(notebooks.nbConvertedAt),
    gte(notebooks.nbConvertedAt, from),
    lte(notebooks.nbConvertedAt, to),
    eq(notebooks.nbWorkflow, "lead_queue"),
  ];
  const [convertedRow] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(notebooks)
    .where(and(...convertedConditions));

  const claimed = Number(claimedRow?.n ?? 0);
  const converted = Number(convertedRow?.n ?? 0);

  return {
    activities: Number(activityRow?.activities ?? 0),
    activeUsers: Number(activityRow?.activeUsers ?? 0),
    leadsClaimed: claimed,
    leadsConverted: converted,
    conversionRate: claimed > 0 ? converted / claimed : 0,
  };
}

// ─── Top sales by activity ─────────────────────────────────────────────

export type NotebookByUserRow = {
  userId: number;
  username: string;
  fullName: string;
  activityCount: number;
  leadsClaimed: number;
  leadsConverted: number;
  conversionRate: number;
};

export async function getNotebookByUser(
  filter: NotebookFilter,
  limit = 10,
): Promise<NotebookByUserRow[]> {
  const { from, to, workflow } = filter;

  // Activity counts per actor
  const activityConditions = [
    sql`${notebookHistories.action} IN ('created', 'updated')`,
    gte(notebookHistories.createdAt, from),
    lte(notebookHistories.createdAt, to),
    ne(notebooks.nbEntryType, "personal_activity"),
    isNotNull(notebookHistories.actionBy),
    eq(users.userIsEnable, true),
  ];
  if (workflow !== "all") {
    activityConditions.push(eq(notebooks.nbWorkflow, workflow));
  }

  const activityRows = await db
    .select({
      userId: users.userId,
      username: users.username,
      firstname: users.userFirstname,
      lastname: users.userLastname,
      nickname: users.userNickname,
      count: sql<number>`COUNT(*)`,
    })
    .from(notebookHistories)
    .innerJoin(notebooks, eq(notebookHistories.notebookId, notebooks.id))
    .innerJoin(users, eq(notebookHistories.actionBy, users.userId))
    .where(and(...activityConditions))
    .groupBy(
      users.userId,
      users.username,
      users.userFirstname,
      users.userLastname,
      users.userNickname,
    );

  // Claimed counts per `nb_manage_by` user, lead_queue only
  const claimedRows = await db
    .select({
      userId: notebooks.nbManageBy,
      n: sql<number>`COUNT(*)`,
    })
    .from(notebooks)
    .where(
      and(
        isNotNull(notebooks.nbClaimedAt),
        gte(notebooks.nbClaimedAt, from),
        lte(notebooks.nbClaimedAt, to),
        eq(notebooks.nbWorkflow, "lead_queue"),
        isNotNull(notebooks.nbManageBy),
      ),
    )
    .groupBy(notebooks.nbManageBy);

  const claimedMap = new Map<number, number>();
  for (const r of claimedRows) {
    if (r.userId !== null) claimedMap.set(Number(r.userId), Number(r.n ?? 0));
  }

  // Converted counts per `nb_manage_by`
  const convertedRows = await db
    .select({
      userId: notebooks.nbManageBy,
      n: sql<number>`COUNT(*)`,
    })
    .from(notebooks)
    .where(
      and(
        isNotNull(notebooks.nbConvertedAt),
        gte(notebooks.nbConvertedAt, from),
        lte(notebooks.nbConvertedAt, to),
        eq(notebooks.nbWorkflow, "lead_queue"),
        isNotNull(notebooks.nbManageBy),
      ),
    )
    .groupBy(notebooks.nbManageBy);

  const convertedMap = new Map<number, number>();
  for (const r of convertedRows) {
    if (r.userId !== null) convertedMap.set(Number(r.userId), Number(r.n ?? 0));
  }

  return activityRows
    .map((r) => {
      const userId = Number(r.userId);
      const fullName = [r.firstname, r.lastname].filter(Boolean).join(" ").trim();
      const withNick = r.nickname
        ? `${fullName} (${r.nickname})`
        : fullName || "—";
      const claimed = claimedMap.get(userId) ?? 0;
      const converted = convertedMap.get(userId) ?? 0;
      return {
        userId,
        username: r.username,
        fullName: withNick,
        activityCount: Number(r.count ?? 0),
        leadsClaimed: claimed,
        leadsConverted: converted,
        conversionRate: claimed > 0 ? converted / claimed : 0,
      };
    })
    .sort((a, b) => b.activityCount - a.activityCount)
    .slice(0, limit);
}

// ─── Daily activity trend ──────────────────────────────────────────────

export type NotebookTrendPoint = {
  day: string; // YYYY-MM-DD
  activities: number;
};

export async function getNotebookDailyTrend(
  filter: NotebookFilter,
): Promise<NotebookTrendPoint[]> {
  const { from, to, workflow } = filter;

  const dayExpr = sql<string>`DATE_FORMAT(${notebookHistories.createdAt}, '%Y-%m-%d')`;

  const conditions = [
    sql`${notebookHistories.action} IN ('created', 'updated')`,
    gte(notebookHistories.createdAt, from),
    lte(notebookHistories.createdAt, to),
    ne(notebooks.nbEntryType, "personal_activity"),
  ];
  if (workflow !== "all") {
    conditions.push(eq(notebooks.nbWorkflow, workflow));
  }

  const rows = await db
    .select({
      day: dayExpr,
      activities: sql<number>`COUNT(*)`,
    })
    .from(notebookHistories)
    .innerJoin(notebooks, eq(notebookHistories.notebookId, notebooks.id))
    .where(and(...conditions))
    .groupBy(dayExpr)
    .orderBy(dayExpr);

  return rows.map((r) => ({
    day: String(r.day ?? ""),
    activities: Number(r.activities ?? 0),
  }));
}
