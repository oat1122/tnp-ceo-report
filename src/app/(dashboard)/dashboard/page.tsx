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

import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
    <Card className="gap-1 px-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="text-3xl font-semibold tabular-nums text-foreground">
        {typeof value === "number" ? value.toLocaleString("th-TH") : value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

export default async function DashboardHomePage() {
  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }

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
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {formatDate(new Date(), "long")}
        </p>
      </div>

      <Card className="px-6">
        <h2 className="text-lg font-medium">ยินดีต้อนรับ</h2>
        <p className="text-sm text-muted-foreground">
          {user
            ? `เข้าสู่ระบบในชื่อ: ${user.username ?? user.email ?? user.user_id}`
            : "ยังไม่ได้ verify auth กับ Laravel — middleware จะ redirect ไป /login เมื่อ Laravel กลับมา online"}
        </p>
      </Card>

      {dbError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">DB query failed</p>
          <p className="mt-1 break-all font-mono text-xs">{dbError}</p>
          <p className="mt-2 text-xs">
            ตรวจ <code>DATABASE_URL</code> ใน <code>.env.local</code> และ confirm
            ว่า read-only MySQL user มี SELECT บน <code>tnpdb_dev</code> — ดู{" "}
            <code>.claude/rules/db-access.md</code>
          </p>
        </div>
      ) : null}

      {overview ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KpiCard
            label="Total Active Customers"
            value={overview.total}
            hint="cus_is_use = true"
          />
          <KpiCard label="Allocated" value={allocated} hint="มีผู้ดูแล (sales)" />
          <KpiCard label="Pool" value={pool} hint="รอจัดสรร" />
        </section>
      ) : null}

      {overview && overview.bySource.length > 0 ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">Customers by Source</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Source</TableHead>
                <TableHead className="text-right">Count</TableHead>
                <TableHead className="text-right">% of total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overview.bySource.map((row) => {
                const pct = overview!.total
                  ? (row.count / overview!.total) * 100
                  : 0;
                return (
                  <TableRow key={row.source}>
                    <TableCell>
                      {SOURCE_LABEL[row.source] ?? row.source}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.count.toLocaleString("th-TH")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {pct.toFixed(1)}%
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : null}

      {recent.length > 0 ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">Recent Customers</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Allocation</TableHead>
                <TableHead className="text-right">Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((c) => {
                const fullName =
                  c.name ||
                  [c.firstname, c.lastname].filter(Boolean).join(" ") ||
                  "—";
                return (
                  <TableRow key={c.id}>
                    <TableCell>{fullName}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {c.company || "—"}
                    </TableCell>
                    <TableCell>
                      {c.source ? SOURCE_LABEL[c.source] ?? c.source : "—"}
                    </TableCell>
                    <TableCell>
                      {c.allocationStatus
                        ? ALLOCATION_LABEL[c.allocationStatus] ??
                          c.allocationStatus
                        : "—"}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {c.createdDate ? formatDate(c.createdDate, "short") : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      ) : null}

      <div className="rounded-lg border border-dashed border-border bg-muted p-4 text-xs text-muted-foreground">
        <strong className="block font-medium text-foreground">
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
