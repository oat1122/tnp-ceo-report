/**
 * Dashboard home — Phase 0 / first Drizzle smoke test.
 *
 * Server Component. Pulls customer overview + recent list from MySQL via
 * Drizzle (read-only). When DATABASE_URL is unset or the read-only user
 * isn't provisioned yet, the page renders the layout with a clear error
 * box instead of crashing.
 *
 * URL: /dashboard
 */

import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";

import { getCustomerOverview, getRecentCustomers } from "./_queries";

const SOURCE_LABEL: Record<string, string> = {
  sales: "Sales (direct)",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

const ALLOCATION_LABEL: Record<string, string> = {
  pool: "Pool (รอจัดสรร)",
  allocated: "Allocated (มีผู้ดูแล)",
};

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
        {label}
      </p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">
        {typeof value === "number" ? value.toLocaleString("th-TH") : value}
      </p>
      {hint ? <p className="mt-1 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export default async function DashboardHomePage() {
  // 1. Auth — best-effort. Laravel may be down in dev.
  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }

  // 2. DB queries — best-effort. DATABASE_URL may be unset or the read-only
  //    user not yet provisioned. Render the layout with an error box instead
  //    of crashing the whole page.
  let overview: Awaited<ReturnType<typeof getCustomerOverview>> | null = null;
  let recent: Awaited<ReturnType<typeof getRecentCustomers>> = [];
  let dbError: string | null = null;
  try {
    [overview, recent] = await Promise.all([
      getCustomerOverview(),
      getRecentCustomers(5),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  const pool = overview?.byAllocation.find((r) => r.status === "pool")?.count ?? 0;
  const allocated =
    overview?.byAllocation.find((r) => r.status === "allocated")?.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {formatDate(new Date(), "long")}
        </p>
      </div>

      {/* Auth status */}
      <div className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-medium">ยินดีต้อนรับ</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {user
            ? `เข้าสู่ระบบในชื่อ: ${user.username ?? user.email ?? user.user_id}`
            : "ยังไม่ได้ verify auth กับ Laravel — middleware จะ redirect ไป /login เมื่อ Laravel กลับมา online"}
        </p>
      </div>

      {/* DB error fallback */}
      {dbError ? (
        <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm dark:border-red-800 dark:bg-red-950">
          <p className="font-semibold text-red-900 dark:text-red-200">
            DB query failed
          </p>
          <p className="mt-1 break-all font-mono text-xs text-red-800 dark:text-red-300">
            {dbError}
          </p>
          <p className="mt-2 text-xs text-red-700 dark:text-red-400">
            ตรวจ <code>DATABASE_URL</code> ใน <code>.env.local</code> และ
            confirm ว่า read-only MySQL user มี SELECT บน{" "}
            <code>tnpdb_dev</code> — ดู{" "}
            <code>.claude/rules/db-access.md</code>
          </p>
        </div>
      ) : null}

      {/* KPI cards */}
      {overview ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard
            label="Total Active Customers"
            value={overview.total}
            hint="cus_is_use = true"
          />
          <KpiCard
            label="Allocated"
            value={allocated}
            hint="มีผู้ดูแล (sales)"
          />
          <KpiCard
            label="Pool"
            value={pool}
            hint="รอจัดสรร"
          />
        </section>
      ) : null}

      {/* Source breakdown */}
      {overview && overview.bySource.length > 0 ? (
        <section className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-lg font-medium">Customers by Source</h2>
          <table className="mt-4 w-full text-sm">
            <thead className="border-b border-zinc-200 dark:border-zinc-800">
              <tr className="text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                <th className="pb-2">Source</th>
                <th className="pb-2 text-right">Count</th>
                <th className="pb-2 text-right">% of total</th>
              </tr>
            </thead>
            <tbody>
              {overview.bySource.map((row) => {
                const pct = overview!.total
                  ? (row.count / overview!.total) * 100
                  : 0;
                return (
                  <tr
                    key={row.source}
                    className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60"
                  >
                    <td className="py-2">
                      {SOURCE_LABEL[row.source] ?? row.source}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {row.count.toLocaleString("th-TH")}
                    </td>
                    <td className="py-2 text-right tabular-nums text-zinc-500">
                      {pct.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}

      {/* Recent customers */}
      {recent.length > 0 ? (
        <section className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-lg font-medium">Recent Customers</h2>
          <table className="mt-4 w-full text-sm">
            <thead className="border-b border-zinc-200 dark:border-zinc-800">
              <tr className="text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                <th className="pb-2">Name</th>
                <th className="pb-2">Company</th>
                <th className="pb-2">Source</th>
                <th className="pb-2">Allocation</th>
                <th className="pb-2 text-right">Created</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((c) => {
                const fullName =
                  c.name ||
                  [c.firstname, c.lastname].filter(Boolean).join(" ") ||
                  "—";
                return (
                  <tr
                    key={c.id}
                    className="border-b border-zinc-100 last:border-0 dark:border-zinc-800/60"
                  >
                    <td className="py-2">{fullName}</td>
                    <td className="py-2 text-zinc-600 dark:text-zinc-400">
                      {c.company || "—"}
                    </td>
                    <td className="py-2">
                      {c.source ? SOURCE_LABEL[c.source] ?? c.source : "—"}
                    </td>
                    <td className="py-2">
                      {c.allocationStatus
                        ? ALLOCATION_LABEL[c.allocationStatus] ??
                          c.allocationStatus
                        : "—"}
                    </td>
                    <td className="py-2 text-right text-xs text-zinc-500">
                      {c.createdDate ? formatDate(c.createdDate, "short") : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}

      {/* Phase 0 hint — keep until first real report ships */}
      <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/40">
        <strong className="block font-medium text-zinc-700 dark:text-zinc-300">
          Phase 0 — Drizzle smoke test
        </strong>
        Data above pulled from <code>master_customers</code> via
        <code className="mx-1">lib/db</code> (read-only). Phase 1 จะแยก
        sales-report ออกเป็น <code>app/(dashboard)/sales/</code> ตาม
        <code className="mx-1">roadmap.md</code>
      </div>
    </div>
  );
}
