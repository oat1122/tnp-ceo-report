/**
 * Sales report — Drizzle SELECT queries.
 *
 * Active-row filters (per schema JSDoc):
 *   - quotations: status NOT IN ('draft', 'rejected') for "quoted revenue"
 *   - invoices:   status IN ('partial_paid', 'fully_paid') for "paid revenue"
 *   - master_customers: cusIsUse = true
 *
 * Decimal columns (mysql2 driver) come back as strings. Wrap with `Number(...)`
 * before returning so chart components don't have to repeat the dance.
 */

import "server-only";

import {
  and,
  between,
  desc,
  eq,
  gte,
  inArray,
  lte,
  not,
  sql,
  sum,
} from "drizzle-orm";

import { db } from "@/lib/db";
import { invoices, masterCustomers, quotations, users } from "@/lib/db/schema";

import type { SalesFilter } from "./_schemas";

const QUOTED_STATUSES = ["pending_review", "approved", "sent", "completed"] as const;
const PAID_STATUSES = ["partial_paid", "fully_paid"] as const;

/** KPI row — quoted total + paid total + counts (single date range). */
export async function getSalesKpis(filter: SalesFilter) {
  const { from, to } = filter;

  const [quotedRow] = await db
    .select({
      total: sum(quotations.totalAmount),
      count: sql<number>`COUNT(*)`,
    })
    .from(quotations)
    .where(
      and(
        between(quotations.createdAt, from, to),
        inArray(quotations.status, [...QUOTED_STATUSES]),
      ),
    );

  const [paidRow] = await db
    .select({
      total: sum(invoices.paidAmount),
      count: sql<number>`COUNT(*)`,
    })
    .from(invoices)
    .where(
      and(
        between(invoices.createdAt, from, to),
        inArray(invoices.status, [...PAID_STATUSES]),
      ),
    );

  const quotedTotal = Number(quotedRow?.total ?? 0);
  const paidTotal = Number(paidRow?.total ?? 0);

  return {
    quotedTotal,
    paidTotal,
    quotedCount: Number(quotedRow?.count ?? 0),
    paidCount: Number(paidRow?.count ?? 0),
    paidRate: quotedTotal > 0 ? paidTotal / quotedTotal : 0,
  };
}

/** Monthly trend — quoted + paid revenue grouped by `YYYY-MM`. */
export async function getMonthlyTrend(filter: SalesFilter) {
  const { from, to } = filter;

  const monthExprQ = sql<string>`DATE_FORMAT(${quotations.createdAt}, '%Y-%m')`;
  const quoted = await db
    .select({
      month: monthExprQ,
      total: sum(quotations.totalAmount),
    })
    .from(quotations)
    .where(
      and(
        between(quotations.createdAt, from, to),
        inArray(quotations.status, [...QUOTED_STATUSES]),
      ),
    )
    .groupBy(monthExprQ)
    .orderBy(monthExprQ);

  const monthExprI = sql<string>`DATE_FORMAT(${invoices.createdAt}, '%Y-%m')`;
  const paid = await db
    .select({
      month: monthExprI,
      total: sum(invoices.paidAmount),
    })
    .from(invoices)
    .where(
      and(
        between(invoices.createdAt, from, to),
        inArray(invoices.status, [...PAID_STATUSES]),
      ),
    )
    .groupBy(monthExprI)
    .orderBy(monthExprI);

  const merged = new Map<string, { quoted: number; paid: number }>();
  for (const row of quoted) {
    if (!row.month) continue;
    merged.set(row.month, {
      quoted: Number(row.total ?? 0),
      paid: 0,
    });
  }
  for (const row of paid) {
    if (!row.month) continue;
    const cur = merged.get(row.month) ?? { quoted: 0, paid: 0 };
    cur.paid = Number(row.total ?? 0);
    merged.set(row.month, cur);
  }

  return Array.from(merged.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, quoted: v.quoted, paid: v.paid }));
}

/** Quotation status breakdown — count + sum per status (no status filter). */
export async function getStatusBreakdown(filter: SalesFilter) {
  const { from, to } = filter;

  const rows = await db
    .select({
      status: quotations.status,
      count: sql<number>`COUNT(*)`,
      total: sum(quotations.totalAmount),
    })
    .from(quotations)
    .where(between(quotations.createdAt, from, to))
    .groupBy(quotations.status);

  return rows.map((r) => ({
    status: r.status ?? "unknown",
    count: Number(r.count),
    total: Number(r.total ?? 0),
  }));
}

/** Top 10 customers by paid revenue (uses `customer_company` snapshot — no JOIN). */
export async function getTopCustomers(filter: SalesFilter, limit = 10) {
  const { from, to } = filter;

  const totalExpr = sum(invoices.paidAmount);
  const countExpr = sql<number>`COUNT(*)`;

  const rows = await db
    .select({
      customerId: invoices.customerId,
      customerCompany: invoices.customerCompany,
      total: totalExpr,
      count: countExpr,
    })
    .from(invoices)
    .where(
      and(
        between(invoices.createdAt, from, to),
        inArray(invoices.status, [...PAID_STATUSES]),
      ),
    )
    .groupBy(invoices.customerId, invoices.customerCompany)
    .orderBy(desc(totalExpr))
    .limit(limit);

  return rows.map((r) => ({
    customerId: r.customerId,
    customerCompany: r.customerCompany ?? "—",
    total: Number(r.total ?? 0),
    count: Number(r.count),
  }));
}

/** KPIs for the previous period (same duration, shifted backwards). */
export async function getPreviousPeriodKpis(filter: SalesFilter) {
  const duration = filter.to.getTime() - filter.from.getTime();
  const prevFrom = new Date(filter.from.getTime() - duration);
  const prevTo = new Date(filter.to.getTime() - duration);
  return getSalesKpis({ from: prevFrom, to: prevTo });
}

/** Paid revenue by master_customers.cusSource (Sales/Telesales/Online/Walk-in). */
export async function getRevenueBySource(filter: SalesFilter) {
  const { from, to } = filter;

  const rows = await db
    .select({
      source: masterCustomers.cusSource,
      total: sum(invoices.paidAmount),
      count: sql<number>`COUNT(*)`,
    })
    .from(invoices)
    .innerJoin(masterCustomers, eq(invoices.customerId, masterCustomers.cusId))
    .where(
      and(
        gte(invoices.createdAt, from),
        lte(invoices.createdAt, to),
        inArray(invoices.status, [...PAID_STATUSES]),
        eq(masterCustomers.cusIsUse, true),
      ),
    )
    .groupBy(masterCustomers.cusSource);

  return rows.map((r) => ({
    source: r.source ?? "unknown",
    total: Number(r.total ?? 0),
    count: Number(r.count),
  }));
}

/** Paid revenue grouped by sales person (via cusManageBy → users). */
export async function getRevenueBySalesPerson(filter: SalesFilter) {
  const { from, to } = filter;

  const rows = await db
    .select({
      userId: users.userId,
      name: sql<string>`CONCAT(${users.userFirstname}, ' ', ${users.userLastname})`,
      nickname: users.userNickname,
      total: sum(invoices.paidAmount),
      count: sql<number>`COUNT(*)`,
    })
    .from(invoices)
    .innerJoin(masterCustomers, eq(invoices.customerId, masterCustomers.cusId))
    .innerJoin(users, eq(masterCustomers.cusManageBy, users.userId))
    .where(
      and(
        gte(invoices.createdAt, from),
        lte(invoices.createdAt, to),
        inArray(invoices.status, [...PAID_STATUSES]),
        eq(masterCustomers.cusIsUse, true),
        eq(users.userIsEnable, true),
        not(users.userIsDeleted),
      ),
    )
    .groupBy(users.userId, users.userFirstname, users.userLastname, users.userNickname)
    .orderBy(desc(sum(invoices.paidAmount)));

  return rows.map((r) => ({
    userId: r.userId,
    name: r.name ?? "—",
    nickname: r.nickname ?? "",
    total: Number(r.total ?? 0),
    count: Number(r.count),
  }));
}

/** Outstanding receivables — unpaid/overdue invoices. */
export async function getOutstandingReceivables(filter: SalesFilter) {
  const { from, to } = filter;
  const OUTSTANDING_STATUSES = ["pending", "sent", "overdue"] as const;

  const [totals] = await db
    .select({
      totalAmount: sum(invoices.totalAmount),
      paidAmount: sum(invoices.paidAmount),
      count: sql<number>`COUNT(*)`,
      overdueCount: sql<number>`SUM(CASE WHEN ${invoices.status} = 'overdue' THEN 1 ELSE 0 END)`,
    })
    .from(invoices)
    .where(
      and(
        gte(invoices.createdAt, from),
        lte(invoices.createdAt, to),
        inArray(invoices.status, [...OUTSTANDING_STATUSES]),
      ),
    );

  const outstanding = Number(totals?.totalAmount ?? 0) - Number(totals?.paidAmount ?? 0);

  const topOutstanding = await db
    .select({
      customerId: invoices.customerId,
      customerCompany: invoices.customerCompany,
      number: invoices.number,
      status: invoices.status,
      totalAmount: invoices.totalAmount,
      paidAmount: invoices.paidAmount,
      dueDate: invoices.dueDate,
    })
    .from(invoices)
    .where(
      and(
        gte(invoices.createdAt, from),
        lte(invoices.createdAt, to),
        inArray(invoices.status, [...OUTSTANDING_STATUSES]),
      ),
    )
    .orderBy(desc(invoices.totalAmount))
    .limit(10);

  return {
    outstanding,
    totalInvoiced: Number(totals?.totalAmount ?? 0),
    totalPaid: Number(totals?.paidAmount ?? 0),
    count: Number(totals?.count ?? 0),
    overdueCount: Number(totals?.overdueCount ?? 0),
    items: topOutstanding.map((r) => ({
      customerId: r.customerId,
      customerCompany: r.customerCompany ?? "—",
      number: r.number,
      status: r.status ?? "pending",
      remaining: Number(r.totalAmount ?? 0) - Number(r.paidAmount ?? 0),
      dueDate: r.dueDate,
    })),
  };
}
