/**
 * Customer Care — Recall report by sales user (`/sales/customer-care`).
 *
 * Mirrors the existing tnp-frontend RecallBySalesTable (Telesales dashboard).
 * KPI cards drill down to a customer list filtered by status; per-user
 * cells (waiting/in_criteria/made) drill down to that user's customers
 * for the selected status.
 */

import Link from "next/link";

import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, formatNumber } from "@/lib/format";

import { RecallFilters } from "./_components/recall-filters";
import { getRecallStatsByUser, getRecallSummary } from "./_queries";
import { RecallFilterSchema } from "./_schemas";

const SOURCE_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

type DrillStatus = "all" | "waiting" | "in_criteria" | "made";
type Tone = "default" | "danger" | "success" | "info";

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildDrillHref(
  base: { from: Date; to: Date; source: string },
  status: DrillStatus,
  user?: number,
): string {
  const params = new URLSearchParams();
  params.set("from", toInputDate(base.from));
  params.set("to", toInputDate(base.to));
  if (base.source !== "all") params.set("source", base.source);
  if (status !== "all") params.set("status", status);
  if (user) params.set("user", String(user));
  return `/sales/customer-care/customers?${params.toString()}`;
}

function StatCard({
  label,
  value,
  tone = "default",
  hint,
  href,
}: {
  label: string;
  value: string;
  tone?: Tone;
  hint?: string;
  href: string;
}) {
  const valueClass =
    tone === "danger"
      ? "text-destructive"
      : tone === "success"
        ? "text-success"
        : tone === "info"
          ? "text-info"
          : "text-foreground";

  return (
    <Link
      href={href}
      className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="gap-1 px-4 transition-colors group-hover:bg-accent">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className={`text-2xl font-semibold tabular-nums ${valueClass}`}>
          {value}
        </p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </Card>
    </Link>
  );
}

export default async function CustomerCareRecallPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = RecallFilterSchema.parse(raw);

  let rows: Awaited<ReturnType<typeof getRecallStatsByUser>> = [];
  let summary: Awaited<ReturnType<typeof getRecallSummary>> | null = null;
  let dbError: string | null = null;

  try {
    [rows, summary] = await Promise.all([
      getRecallStatsByUser(filter),
      getRecallSummary(filter),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  const drillBase = { from: filter.from, to: filter.to, source: filter.source };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            การดูแลลูกค้า · Recall
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ประสิทธิภาพการติดตามลูกค้ารายบุคคล (Recall Performance by Sales)
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            ช่วง: {formatDate(filter.from, "medium")} —{" "}
            {formatDate(filter.to, "medium")} · Source:{" "}
            {SOURCE_LABEL[filter.source] ?? filter.source}
          </p>
        </div>
        <RecallFilters
          from={filter.from}
          to={filter.to}
          source={filter.source}
        />
      </div>

      {dbError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">DB query failed</p>
          <p className="mt-1 break-all font-mono text-xs">{dbError}</p>
        </div>
      ) : null}

      {summary ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="ลูกค้าทั้งหมด"
            value={formatNumber(summary.totalCustomers)}
            hint={`${formatNumber(summary.salesUserCount)} Sales`}
            href={buildDrillHref(drillBase, "all")}
          />
          <StatCard
            label="รอกด Recall (ตกเกณฑ์)"
            value={formatNumber(summary.waitingCount)}
            tone="danger"
            hint="cd_last_datetime < ปัจจุบัน"
            href={buildDrillHref(drillBase, "waiting")}
          />
          <StatCard
            label="อยู่ในเกณฑ์"
            value={formatNumber(summary.inCriteriaCount)}
            tone="success"
            hint="cd_last_datetime ≥ ปัจจุบัน"
            href={buildDrillHref(drillBase, "in_criteria")}
          />
          <StatCard
            label="กด Recall (ในรอบนี้)"
            value={formatNumber(summary.recallsMadeCount)}
            tone="info"
            hint={`${formatDate(filter.from, "short")} — ${formatDate(filter.to, "short")}`}
            href={buildDrillHref(drillBase, "made")}
          />
        </section>
      ) : null}

      {summary ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">ตารางตามรายบุคคล</h2>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">ไม่มีข้อมูล</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>พนักงานขาย</TableHead>
                  <TableHead className="text-right">ลูกค้าทั้งหมด</TableHead>
                  <TableHead className="text-right text-destructive">
                    รอกด Recall
                  </TableHead>
                  <TableHead className="text-right text-success">
                    อยู่ในเกณฑ์
                  </TableHead>
                  <TableHead className="text-right text-info">
                    กด Recall (รอบนี้)
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <TableRow key={u.userId}>
                    <TableCell>
                      <Link
                        href={buildDrillHref(drillBase, "all", u.userId)}
                        className="hover:underline"
                      >
                        <div className="font-medium">{u.fullName}</div>
                        <div className="text-xs text-muted-foreground">
                          {u.username}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(u.totalCustomers)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={buildDrillHref(drillBase, "waiting", u.userId)}
                        className={
                          u.waitingCount > 0
                            ? "inline-block rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive tabular-nums hover:bg-destructive/20"
                            : "tabular-nums text-muted-foreground hover:underline"
                        }
                      >
                        {formatNumber(u.waitingCount)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={buildDrillHref(
                          drillBase,
                          "in_criteria",
                          u.userId,
                        )}
                        className="tabular-nums text-success hover:underline"
                      >
                        {formatNumber(u.inCriteriaCount)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={buildDrillHref(drillBase, "made", u.userId)}
                        className="inline-block rounded-full border border-info/40 px-2 py-0.5 text-xs font-medium text-info tabular-nums hover:bg-info/10"
                      >
                        {formatNumber(u.recallsMadeCount)}
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      ) : null}
    </div>
  );
}
