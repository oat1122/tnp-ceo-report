/**
 * Customer drill-down query — paginated list of customers matching the
 * recall status (waiting / in_criteria / made / all) for the current
 * date+source filter, optionally narrowed to one sales user.
 *
 * Status semantics:
 *   waiting     : cd_last_datetime <  NOW()
 *   in_criteria : cd_last_datetime >= NOW()
 *   made        : EXISTS recall_action_logs(customer_id, [user_id], created_at IN range)
 *   all         : no status filter (still gated by date+source+active rows)
 *
 * `user` filter applies differently per status:
 *   - made:  filters recall_action_logs.user_id (who took the action)
 *   - other: filters master_customers.cus_manage_by (current assignment)
 */

import "server-only";

import {
  and,
  eq,
  exists,
  gte,
  isNotNull,
  lt,
  lte,
  sql,
  type SQL,
} from "drizzle-orm";

import { db } from "@/lib/db";
import {
  customerDetails,
  masterCustomerGroups,
  masterCustomers,
  recallActionLogs,
  users,
} from "@/lib/db/schema";

import type { CustomerListFilter } from "./_schemas";

export type CustomerListRow = {
  cusId: string;
  cusName: string | null;
  cusCompany: string | null;
  cusTel1: string | null;
  cusSource: string | null;
  salesFullName: string;
  salesUserId: number | null;
  recallGroup: string | null;
  cdLastDatetime: Date | null;
  cdUpdatedDate: Date | null;
};

function buildConditions(filter: CustomerListFilter): SQL[] {
  const conditions: SQL[] = [
    eq(masterCustomers.cusIsUse, true),
    eq(customerDetails.cdIsUse, true),
    eq(users.userIsEnable, true),
    isNotNull(masterCustomers.cusManageBy),
  ];

  if (filter.source !== "all") {
    conditions.push(eq(masterCustomers.cusSource, filter.source));
  }

  // user filter — semantics depend on status (see file header).
  if (filter.user && filter.status !== "made") {
    conditions.push(eq(users.userId, filter.user));
  }

  switch (filter.status) {
    case "waiting":
      conditions.push(lt(customerDetails.cdLastDatetime, sql`NOW()`));
      break;
    case "in_criteria":
      conditions.push(gte(customerDetails.cdLastDatetime, sql`NOW()`));
      break;
    case "made": {
      const actionConditions: SQL[] = [
        eq(recallActionLogs.customerId, masterCustomers.cusId),
        gte(recallActionLogs.createdAt, filter.from),
        lte(recallActionLogs.createdAt, filter.to),
      ];
      if (filter.user) {
        actionConditions.push(eq(recallActionLogs.userId, filter.user));
      }
      const subq = db
        .select({ one: sql`1` })
        .from(recallActionLogs)
        .where(and(...actionConditions));
      conditions.push(exists(subq));
      break;
    }
    case "all":
    default:
      break;
  }

  return conditions;
}

export async function getCustomerList(
  filter: CustomerListFilter,
): Promise<CustomerListRow[]> {
  const conditions = buildConditions(filter);
  const offset = (filter.page - 1) * filter.pageSize;

  const rows = await db
    .select({
      cusId: masterCustomers.cusId,
      cusName: masterCustomers.cusName,
      cusFirstname: masterCustomers.cusFirstname,
      cusLastname: masterCustomers.cusLastname,
      cusCompany: masterCustomers.cusCompany,
      cusTel1: masterCustomers.cusTel1,
      cusSource: masterCustomers.cusSource,
      salesUserId: users.userId,
      salesFirstname: users.userFirstname,
      salesLastname: users.userLastname,
      salesNickname: users.userNickname,
      recallGroup: masterCustomerGroups.mcgName,
      cdLastDatetime: customerDetails.cdLastDatetime,
      cdUpdatedDate: customerDetails.cdUpdatedDate,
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
    .orderBy(customerDetails.cdLastDatetime)
    .limit(filter.pageSize)
    .offset(offset);

  return rows.map((r) => {
    const sales = [r.salesFirstname, r.salesLastname]
      .filter(Boolean)
      .join(" ")
      .trim();
    const salesFullName = r.salesNickname
      ? `${sales} (${r.salesNickname})`
      : sales || "—";
    const cusFullName =
      r.cusName ||
      [r.cusFirstname, r.cusLastname].filter(Boolean).join(" ").trim() ||
      null;

    return {
      cusId: r.cusId,
      cusName: cusFullName,
      cusCompany: r.cusCompany,
      cusTel1: r.cusTel1,
      cusSource: r.cusSource,
      salesFullName,
      salesUserId: Number(r.salesUserId),
      recallGroup: r.recallGroup,
      cdLastDatetime: r.cdLastDatetime,
      cdUpdatedDate: r.cdUpdatedDate,
    };
  });
}

export async function getCustomerListCount(
  filter: CustomerListFilter,
): Promise<number> {
  const conditions = buildConditions(filter);

  const [row] = await db
    .select({ total: sql<number>`COUNT(*)` })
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

  return Number(row?.total ?? 0);
}
