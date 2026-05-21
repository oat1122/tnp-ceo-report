/**
 * Pricing report — Drizzle SELECT queries.
 *
 * Active-row filter: `pricing_requests.prIsDeleted = false` everywhere.
 *
 * Status semantics — `master_status.statusType = 1` partitions PR statuses.
 * The funnel order + status names are mirrored from Laravel's
 * PricingController so the report stays meaningful even if the UUID set
 * shifts. If a new status appears in the data that isn't in
 * `STATUS_ORDER`, it falls through to the bottom of the funnel.
 *
 * Conversion bridge — a PR is "converted" when at least one row in
 * `quotations` references it via `primary_pricing_request_id`. The plan
 * originally called for the `quotation_pricing_requests` junction (one
 * quote can bundle multiple PRs), but that refactor's create-table
 * migration (2025_08_08_000001) is still pending in this DB. The other
 * 2025-08-08 migrations DID land — the `quotations` table has the renamed
 * column `primary_pricing_request_id` (was `pricing_request_id`) plus a
 * `primary_pricing_request_ids` JSON column for multi-PR cases. We use
 * the singular FK; flip back to the junction once it lands.
 *
 * "Allocated amount" is therefore `SUM(quotations.totalAmount)` for the
 * subset of quotations that point at a PR — coarser than per-PR allocation
 * but accurate while the model stays 1:1.
 *
 * Aging — there is no status-history table in the source DB. We bucket by
 * `prCreatedDate` for PRs currently in pricing-pending statuses; this is
 * a coarse proxy ("how old is the OLDEST pending PR?"), not true
 * time-in-state. Plan documents this.
 *
 * Decimal columns from mysql2 come back as strings — wrap with `Number(...)`
 * before returning.
 */

import "server-only";

import {
  and,
  between,
  countDistinct,
  desc,
  eq,
  inArray,
  isNotNull,
  sql,
  sum,
} from "drizzle-orm";

import { db } from "@/lib/db";
import {
  masterCustomers,
  masterStatus,
  pricingRequests,
  quotations,
  users,
} from "@/lib/db/schema";

import type { PricingFilter } from "./_schemas";

/**
 * Status display ordering for funnel chart. Mirrors Laravel
 * `app/Http/Controllers/Api/V1/Pricing/PricingController.php` lifecycle.
 * Names below match `master_status.statusName` exactly — keep in sync if
 * Laravel renames anything.
 */
export const STATUS_ORDER = [
  "รอส่งคำขอ",
  "รอทำราคา",
  "แก้ไขรอทำราคา",
  "ได้ราคาแล้ว",
  "ทำราคาไม่ได้",
  "ปฏิเสธงาน",
] as const;

const PENDING_PRICING_STATUSES = ["รอทำราคา", "แก้ไขรอทำราคา"] as const;

/**
 * Quotation statuses that count as "converted" — anything that's actually
 * been issued. Mirrors the active-row filter in /sales (`status NOT IN
 * ('draft', 'rejected')`).
 */
const CONVERTED_QUOTATION_STATUSES = [
  "pending_review",
  "approved",
  "sent",
  "completed",
] as const;

/** KPI summary — total PRs created, total converted to quotation, conversion rate. */
export async function getPricingKpis(filter: PricingFilter) {
  const { from, to } = filter;

  const [createdRow] = await db
    .select({
      count: sql<number>`COUNT(*)`,
    })
    .from(pricingRequests)
    .where(
      and(
        between(pricingRequests.prCreatedDate, from, to),
        eq(pricingRequests.prIsDeleted, false),
      ),
    );

  const [convertedRow] = await db
    .select({
      count: countDistinct(quotations.primaryPricingRequestId),
      allocated: sum(quotations.totalAmount),
    })
    .from(quotations)
    .innerJoin(
      pricingRequests,
      eq(quotations.primaryPricingRequestId, pricingRequests.prId),
    )
    .where(
      and(
        between(pricingRequests.prCreatedDate, from, to),
        eq(pricingRequests.prIsDeleted, false),
        isNotNull(quotations.primaryPricingRequestId),
        inArray(quotations.status, [...CONVERTED_QUOTATION_STATUSES]),
      ),
    );

  // Pending in pricing dept — snapshot, NOT bounded by date filter (executive
  // backlog view: "anything still on someone's desk right now").
  const [pendingRow] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(pricingRequests)
    .innerJoin(
      masterStatus,
      eq(pricingRequests.prStatusId, masterStatus.statusId),
    )
    .where(
      and(
        eq(pricingRequests.prIsDeleted, false),
        eq(masterStatus.statusType, 1),
        inArray(masterStatus.statusName, [...PENDING_PRICING_STATUSES]),
      ),
    );

  const createdCount = Number(createdRow?.count ?? 0);
  const convertedCount = Number(convertedRow?.count ?? 0);
  const allocatedTotal = Number(convertedRow?.allocated ?? 0);

  return {
    createdCount,
    convertedCount,
    allocatedTotal,
    pendingCount: Number(pendingRow?.count ?? 0),
    conversionRate: createdCount > 0 ? convertedCount / createdCount : 0,
  };
}

/**
 * Funnel snapshot — count of currently-active PRs per status.
 *
 * Date-bounded by `prCreatedDate` so the funnel reflects the same cohort
 * the rest of the report shows. Result rows are sorted by STATUS_ORDER.
 */
export async function getFunnelSnapshot(filter: PricingFilter) {
  const { from, to } = filter;

  const rows = await db
    .select({
      status: masterStatus.statusName,
      count: sql<number>`COUNT(*)`,
    })
    .from(pricingRequests)
    .innerJoin(
      masterStatus,
      eq(pricingRequests.prStatusId, masterStatus.statusId),
    )
    .where(
      and(
        between(pricingRequests.prCreatedDate, from, to),
        eq(pricingRequests.prIsDeleted, false),
        eq(masterStatus.statusType, 1),
      ),
    )
    .groupBy(masterStatus.statusName);

  const lookup = new Map(rows.map((r) => [r.status ?? "—", Number(r.count)]));
  const ordered: Array<{ status: string; count: number }> = STATUS_ORDER.map(
    (name) => ({
      status: name,
      count: lookup.get(name) ?? 0,
    }),
  );

  // Tail any unknown statuses that showed up but aren't in STATUS_ORDER
  for (const r of rows) {
    if (
      r.status &&
      !STATUS_ORDER.includes(r.status as (typeof STATUS_ORDER)[number])
    ) {
      ordered.push({ status: r.status, count: Number(r.count) });
    }
  }

  return ordered;
}

/**
 * Volume trend — created PRs vs converted PRs per month (`YYYY-MM`).
 *
 * Created: count of `pricing_requests` rows by `prCreatedDate`.
 * Converted: count of distinct PRs that have an issued `quotations` row
 *   (status not draft/rejected), grouped by `quotations.createdAt`.
 */
export async function getVolumeTrend(filter: PricingFilter) {
  const { from, to } = filter;

  const monthExprC = sql<string>`DATE_FORMAT(${pricingRequests.prCreatedDate}, '%Y-%m')`;
  const created = await db
    .select({
      month: monthExprC,
      count: sql<number>`COUNT(*)`,
    })
    .from(pricingRequests)
    .where(
      and(
        between(pricingRequests.prCreatedDate, from, to),
        eq(pricingRequests.prIsDeleted, false),
      ),
    )
    .groupBy(monthExprC)
    .orderBy(monthExprC);

  const monthExprQ = sql<string>`DATE_FORMAT(${quotations.createdAt}, '%Y-%m')`;
  const converted = await db
    .select({
      month: monthExprQ,
      count: countDistinct(quotations.primaryPricingRequestId),
    })
    .from(quotations)
    .where(
      and(
        between(quotations.createdAt, from, to),
        isNotNull(quotations.primaryPricingRequestId),
        inArray(quotations.status, [...CONVERTED_QUOTATION_STATUSES]),
      ),
    )
    .groupBy(monthExprQ)
    .orderBy(monthExprQ);

  const merged = new Map<string, { created: number; converted: number }>();
  for (const row of created) {
    if (!row.month) continue;
    merged.set(row.month, {
      created: Number(row.count),
      converted: 0,
    });
  }
  for (const row of converted) {
    if (!row.month) continue;
    const cur = merged.get(row.month) ?? { created: 0, converted: 0 };
    cur.converted = Number(row.count);
    merged.set(row.month, cur);
  }

  return Array.from(merged.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, v]) => ({ month, ...v }));
}

/**
 * Aging buckets — for PRs CURRENTLY stuck in pricing-pending statuses,
 * group by age (days since `prCreatedDate`).
 *
 * Snapshot only — date filter doesn't apply. CEO needs to see the live
 * backlog regardless of the filter range.
 *
 * Buckets: <3 / 3–7 / 7–14 / >14 days.
 */
export async function getAgingBuckets() {
  const ageDaysExpr = sql<number>`DATEDIFF(NOW(), ${pricingRequests.prCreatedDate})`;
  const bucketExpr = sql<string>`
    CASE
      WHEN ${ageDaysExpr} < 3 THEN '<3'
      WHEN ${ageDaysExpr} < 7 THEN '3-7'
      WHEN ${ageDaysExpr} < 14 THEN '7-14'
      ELSE '>14'
    END
  `;

  const rows = await db
    .select({
      bucket: bucketExpr,
      count: sql<number>`COUNT(*)`,
    })
    .from(pricingRequests)
    .innerJoin(
      masterStatus,
      eq(pricingRequests.prStatusId, masterStatus.statusId),
    )
    .where(
      and(
        eq(pricingRequests.prIsDeleted, false),
        eq(masterStatus.statusType, 1),
        inArray(masterStatus.statusName, [...PENDING_PRICING_STATUSES]),
      ),
    )
    .groupBy(bucketExpr);

  const lookup = new Map(rows.map((r) => [r.bucket, Number(r.count)]));
  const order = ["<3", "3-7", "7-14", ">14"] as const;
  return order.map((b) => ({ bucket: b, count: lookup.get(b) ?? 0 }));
}

/**
 * Top customers by PR volume in the date range.
 *
 * Two-pass: aggregate PRs by customer, then aggregate quote-side metrics
 * separately, then merge in JS. This avoids LEFT-JOIN cardinality
 * inflation and works without the (not-yet-deployed) junction table.
 *
 * `quotationCount` and `allocatedTotal` reflect issued quotations
 * (status NOT IN draft/rejected) that point at this customer's PRs.
 */
export async function getTopCustomers(filter: PricingFilter, limit = 10) {
  const { from, to } = filter;

  // Pass 1: PRs per customer in the cohort
  const prCountExpr = countDistinct(pricingRequests.prId);
  const aggRows = await db
    .select({
      customerId: pricingRequests.prCusId,
      prCount: prCountExpr,
    })
    .from(pricingRequests)
    .where(
      and(
        between(pricingRequests.prCreatedDate, from, to),
        eq(pricingRequests.prIsDeleted, false),
      ),
    )
    .groupBy(pricingRequests.prCusId)
    .orderBy(desc(prCountExpr))
    .limit(limit);

  // Pass 2: quotation count + revenue per customer-of-PR, restricted to
  // quotations linked to a PR in the same cohort.
  const customerIds = aggRows
    .map((r) => r.customerId)
    .filter((id): id is string => Boolean(id));

  const quoteRows =
    customerIds.length > 0
      ? await db
          .select({
            customerId: pricingRequests.prCusId,
            quotationCount: countDistinct(quotations.id),
            allocatedTotal: sum(quotations.totalAmount),
          })
          .from(quotations)
          .innerJoin(
            pricingRequests,
            eq(quotations.primaryPricingRequestId, pricingRequests.prId),
          )
          .where(
            and(
              between(pricingRequests.prCreatedDate, from, to),
              eq(pricingRequests.prIsDeleted, false),
              isNotNull(quotations.primaryPricingRequestId),
              inArray(quotations.status, [...CONVERTED_QUOTATION_STATUSES]),
              inArray(pricingRequests.prCusId, customerIds),
            ),
          )
          .groupBy(pricingRequests.prCusId)
      : [];
  const quoteLookup = new Map(
    quoteRows.map((q) => [
      q.customerId,
      {
        quotationCount: Number(q.quotationCount),
        allocatedTotal: Number(q.allocatedTotal ?? 0),
      },
    ]),
  );

  const customerRows = customerIds.length
    ? await db
        .select({
          cusId: masterCustomers.cusId,
          cusCompany: masterCustomers.cusCompany,
          cusName: masterCustomers.cusName,
        })
        .from(masterCustomers)
        .where(inArray(masterCustomers.cusId, customerIds))
    : [];
  const nameLookup = new Map(
    customerRows.map((c) => [c.cusId, c.cusCompany || c.cusName || "—"]),
  );

  return aggRows.map((r) => {
    const q = r.customerId ? quoteLookup.get(r.customerId) : undefined;
    return {
      customerId: r.customerId,
      customerLabel: r.customerId
        ? (nameLookup.get(r.customerId) ?? "—")
        : "— (ไม่มี customer)",
      prCount: Number(r.prCount),
      quotationCount: q?.quotationCount ?? 0,
      allocatedTotal: q?.allocatedTotal ?? 0,
    };
  });
}

/**
 * Sales rep performance — PRs created vs converted per user, in the
 * date range. Joined to `users` via `pr_created_by` (UUID match against
 * `users.userUuid`).
 *
 * Only includes users with ≥1 PR in the range. Sorted by PR count desc.
 */
export async function getSalesPerformance(filter: PricingFilter, limit = 20) {
  const { from, to } = filter;

  // Two-pass to avoid LEFT-JOIN inflation: count PRs per user, then
  // separately count which of those PRs got converted (via direct FK on
  // `quotations.primary_pricing_request_id`).
  const prCountExpr = countDistinct(pricingRequests.prId);

  const aggRows = await db
    .select({
      userUuid: pricingRequests.prCreatedBy,
      prCount: prCountExpr,
    })
    .from(pricingRequests)
    .where(
      and(
        between(pricingRequests.prCreatedDate, from, to),
        eq(pricingRequests.prIsDeleted, false),
        isNotNull(pricingRequests.prCreatedBy),
      ),
    )
    .groupBy(pricingRequests.prCreatedBy)
    .orderBy(desc(prCountExpr))
    .limit(limit);

  const userUuidsForConv = aggRows
    .map((r) => r.userUuid)
    .filter((u): u is string => Boolean(u));

  const convRows =
    userUuidsForConv.length > 0
      ? await db
          .select({
            userUuid: pricingRequests.prCreatedBy,
            convertedCount: countDistinct(quotations.primaryPricingRequestId),
          })
          .from(quotations)
          .innerJoin(
            pricingRequests,
            eq(quotations.primaryPricingRequestId, pricingRequests.prId),
          )
          .where(
            and(
              between(pricingRequests.prCreatedDate, from, to),
              eq(pricingRequests.prIsDeleted, false),
              isNotNull(quotations.primaryPricingRequestId),
              inArray(quotations.status, [...CONVERTED_QUOTATION_STATUSES]),
              inArray(pricingRequests.prCreatedBy, userUuidsForConv),
            ),
          )
          .groupBy(pricingRequests.prCreatedBy)
      : [];
  const convLookup = new Map(
    convRows.map((c) => [c.userUuid, Number(c.convertedCount)]),
  );

  const userUuids = aggRows
    .map((r) => r.userUuid)
    .filter((u): u is string => Boolean(u));

  const userRows = userUuids.length
    ? await db
        .select({
          userUuid: users.userUuid,
          firstname: users.userFirstname,
          lastname: users.userLastname,
          nickname: users.userNickname,
          role: users.role,
        })
        .from(users)
        .where(inArray(users.userUuid, userUuids))
    : [];
  const userLookup = new Map(userRows.map((u) => [u.userUuid, u]));

  return aggRows.map((r) => {
    const prCount = Number(r.prCount);
    const convertedCount = r.userUuid ? (convLookup.get(r.userUuid) ?? 0) : 0;
    const u = r.userUuid ? userLookup.get(r.userUuid) : undefined;
    const fullName =
      [u?.firstname, u?.lastname].filter(Boolean).join(" ") ||
      u?.nickname ||
      "—";
    return {
      userUuid: r.userUuid,
      name: fullName,
      role: u?.role ?? "—",
      prCount,
      convertedCount,
      conversionRate: prCount > 0 ? convertedCount / prCount : 0,
    };
  });
}
