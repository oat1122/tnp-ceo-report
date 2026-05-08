/**
 * Dashboard home — Drizzle queries.
 *
 * Server-only (no `"use client"`). Called from `page.tsx` and rendered
 * inside Server Components. See .claude/rules/db-access.md for the
 * read-only contract + soft-delete (cusIsUse) handling.
 */

import "server-only";

import { count, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { masterCustomers } from "@/lib/db/schema";

/**
 * High-level customer counts for the KPI row.
 * All numbers respect `cus_is_use = true` (the table's active-row flag).
 */
export async function getCustomerOverview() {
  const [totalRow] = await db
    .select({ total: count() })
    .from(masterCustomers)
    .where(eq(masterCustomers.cusIsUse, true));

  const bySource = await db
    .select({
      source: masterCustomers.cusSource,
      count: count(),
    })
    .from(masterCustomers)
    .where(eq(masterCustomers.cusIsUse, true))
    .groupBy(masterCustomers.cusSource);

  const byAllocation = await db
    .select({
      status: masterCustomers.cusAllocationStatus,
      count: count(),
    })
    .from(masterCustomers)
    .where(eq(masterCustomers.cusIsUse, true))
    .groupBy(masterCustomers.cusAllocationStatus);

  return {
    total: Number(totalRow?.total ?? 0),
    bySource: bySource.map((r) => ({
      source: r.source ?? "unknown",
      count: Number(r.count),
    })),
    byAllocation: byAllocation.map((r) => ({
      status: r.status ?? "unknown",
      count: Number(r.count),
    })),
  };
}

/**
 * Most recently created customers — for the "Recent" section on the home page.
 */
export async function getRecentCustomers(limit = 5) {
  return db
    .select({
      id: masterCustomers.cusId,
      name: masterCustomers.cusName,
      firstname: masterCustomers.cusFirstname,
      lastname: masterCustomers.cusLastname,
      company: masterCustomers.cusCompany,
      source: masterCustomers.cusSource,
      allocationStatus: masterCustomers.cusAllocationStatus,
      createdDate: masterCustomers.cusCreatedDate,
    })
    .from(masterCustomers)
    .where(eq(masterCustomers.cusIsUse, true))
    .orderBy(desc(masterCustomers.cusCreatedDate))
    .limit(limit);
}
