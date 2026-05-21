/**
 * Notebook drill-down queries — feed the dialog/standalone list view.
 *
 * Three types share a single row shape (NotebookListRow) so the body
 * component can render any of them with one TableHeader/TableBody.
 *
 * Sort:
 *   activities: latest activity first (history.created_at desc)
 *   claimed:    latest claim first   (nb_claimed_at desc)
 *   converted:  latest convert first (nb_converted_at desc)
 */

import "server-only";

import {
  and,
  desc,
  eq,
  gte,
  isNotNull,
  lte,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";

import { db } from "@/lib/db";
import {
  notebookHistories,
  notebooks,
  users,
} from "@/lib/db/schema";

import type { NotebookListFilter, NotebookListType } from "./_schemas";

export type NotebookListRow = {
  /** Stable row id (history id for activities; notebook id otherwise). */
  rowKey: string;
  notebookId: number;
  customerName: string | null;
  contactNumber: string | null;
  workflow: string;
  entryType: string;
  /** What happened — activity action OR "claimed"/"converted". */
  eventLabel: string;
  /** When it happened. */
  occurredAt: Date | null;
  /** Notebook status snapshot. */
  status: string | null;
  /** Sales user — actor for activities, manage_by for claim/convert. */
  salesName: string;
  salesUserId: number | null;
};

function buildSalesFullName(
  firstname: string | null,
  lastname: string | null,
  nickname: string | null,
): string {
  const sales = [firstname, lastname].filter(Boolean).join(" ").trim();
  if (nickname) return `${sales} (${nickname})`;
  return sales || "—";
}

// ─── activities ────────────────────────────────────────────────────────

async function getActivitiesList(
  filter: NotebookListFilter,
): Promise<NotebookListRow[]> {
  const { from, to, workflow, user, page, pageSize } = filter;
  const offset = (page - 1) * pageSize;

  const conditions: SQL[] = [
    sql`${notebookHistories.action} IN ('created', 'updated')`,
    gte(notebookHistories.createdAt, from),
    lte(notebookHistories.createdAt, to),
    ne(notebooks.nbEntryType, "personal_activity"),
  ];
  if (workflow !== "all") conditions.push(eq(notebooks.nbWorkflow, workflow));
  if (user) conditions.push(eq(notebookHistories.actionBy, user));

  const rows = await db
    .select({
      historyId: notebookHistories.id,
      notebookId: notebooks.id,
      customerName: notebooks.nbCustomerName,
      contactNumber: notebooks.nbContactNumber,
      workflow: notebooks.nbWorkflow,
      entryType: notebooks.nbEntryType,
      action: notebookHistories.action,
      historyAt: notebookHistories.createdAt,
      status: notebooks.nbStatus,
      actorId: users.userId,
      actorFirst: users.userFirstname,
      actorLast: users.userLastname,
      actorNick: users.userNickname,
    })
    .from(notebookHistories)
    .innerJoin(notebooks, eq(notebookHistories.notebookId, notebooks.id))
    .leftJoin(users, eq(notebookHistories.actionBy, users.userId))
    .where(and(...conditions))
    .orderBy(desc(notebookHistories.createdAt))
    .limit(pageSize)
    .offset(offset);

  return rows.map((r) => ({
    rowKey: `h-${r.historyId}`,
    notebookId: Number(r.notebookId),
    customerName: r.customerName,
    contactNumber: r.contactNumber,
    workflow: r.workflow ?? "standard",
    entryType: r.entryType ?? "standard",
    eventLabel: r.action,
    occurredAt: r.historyAt,
    status: r.status,
    salesName: buildSalesFullName(r.actorFirst, r.actorLast, r.actorNick),
    salesUserId: r.actorId ? Number(r.actorId) : null,
  }));
}

async function countActivities(filter: NotebookListFilter): Promise<number> {
  const { from, to, workflow, user } = filter;
  const conditions: SQL[] = [
    sql`${notebookHistories.action} IN ('created', 'updated')`,
    gte(notebookHistories.createdAt, from),
    lte(notebookHistories.createdAt, to),
    ne(notebooks.nbEntryType, "personal_activity"),
  ];
  if (workflow !== "all") conditions.push(eq(notebooks.nbWorkflow, workflow));
  if (user) conditions.push(eq(notebookHistories.actionBy, user));

  const [row] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(notebookHistories)
    .innerJoin(notebooks, eq(notebookHistories.notebookId, notebooks.id))
    .where(and(...conditions));
  return Number(row?.n ?? 0);
}

// ─── claimed / converted (lead_queue lifecycle events) ─────────────────

function buildLeadConditions(
  filter: NotebookListFilter,
  field: "claimed" | "converted",
): SQL[] {
  const { from, to, user } = filter;
  const dateCol =
    field === "claimed" ? notebooks.nbClaimedAt : notebooks.nbConvertedAt;

  const conditions: SQL[] = [
    eq(notebooks.nbWorkflow, "lead_queue"),
    isNotNull(dateCol),
    gte(dateCol, from),
    lte(dateCol, to),
  ];
  if (user) conditions.push(eq(notebooks.nbManageBy, user));
  return conditions;
}

async function getLeadList(
  filter: NotebookListFilter,
  field: "claimed" | "converted",
): Promise<NotebookListRow[]> {
  const { page, pageSize } = filter;
  const offset = (page - 1) * pageSize;
  const dateCol =
    field === "claimed" ? notebooks.nbClaimedAt : notebooks.nbConvertedAt;

  const rows = await db
    .select({
      notebookId: notebooks.id,
      customerName: notebooks.nbCustomerName,
      contactNumber: notebooks.nbContactNumber,
      workflow: notebooks.nbWorkflow,
      entryType: notebooks.nbEntryType,
      status: notebooks.nbStatus,
      eventAt: dateCol,
      manageBy: notebooks.nbManageBy,
      salesFirst: users.userFirstname,
      salesLast: users.userLastname,
      salesNick: users.userNickname,
    })
    .from(notebooks)
    .leftJoin(users, eq(notebooks.nbManageBy, users.userId))
    .where(and(...buildLeadConditions(filter, field)))
    .orderBy(desc(dateCol))
    .limit(pageSize)
    .offset(offset);

  return rows.map((r) => ({
    rowKey: `${field}-${r.notebookId}`,
    notebookId: Number(r.notebookId),
    customerName: r.customerName,
    contactNumber: r.contactNumber,
    workflow: r.workflow ?? "lead_queue",
    entryType: r.entryType ?? "standard",
    eventLabel: field,
    occurredAt: r.eventAt,
    status: r.status,
    salesName: buildSalesFullName(r.salesFirst, r.salesLast, r.salesNick),
    salesUserId: r.manageBy ? Number(r.manageBy) : null,
  }));
}

async function countLeads(
  filter: NotebookListFilter,
  field: "claimed" | "converted",
): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(notebooks)
    .where(and(...buildLeadConditions(filter, field)));
  return Number(row?.n ?? 0);
}

// ─── Dispatch ─────────────────────────────────────────────────────────

export async function getNotebookList(
  filter: NotebookListFilter,
): Promise<NotebookListRow[]> {
  switch (filter.type) {
    case "activities":
      return getActivitiesList(filter);
    case "claimed":
      return getLeadList(filter, "claimed");
    case "converted":
      return getLeadList(filter, "converted");
    default: {
      const _exhaustive: never = filter.type;
      void _exhaustive;
      return [];
    }
  }
}

export async function getNotebookListCount(
  filter: NotebookListFilter,
): Promise<number> {
  switch (filter.type) {
    case "activities":
      return countActivities(filter);
    case "claimed":
      return countLeads(filter, "claimed");
    case "converted":
      return countLeads(filter, "converted");
    default: {
      const _exhaustive: never = filter.type;
      void _exhaustive;
      return 0;
    }
  }
}

export type { NotebookListType };
