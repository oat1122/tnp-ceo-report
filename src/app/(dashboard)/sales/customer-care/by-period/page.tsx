/**
 * `/sales/customer-care/by-period`
 *
 * Per-sales view across 3 time windows: Today (live) · Yesterday (rollup)
 * · Last Month (rollup). Today's cells all drill into the customer list.
 * For Yesterday/Last Month, only "Made" drills (status=made + date range);
 * Total/Waiting/InCriteria are point-in-time aggregates with no per-customer
 * history, so those cells are display-only.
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
import { formatNumber } from "@/lib/format";

import type { Period } from "../_periods";
import { SourceFilter } from "./_components/source-filter";
import { getByPeriodStats, type Bucket } from "./_queries";
import { ByPeriodFilterSchema } from "./_schemas";

type DrillStatus = "all" | "waiting" | "in_criteria" | "made";

function buildLiveDrillHref(
  source: string,
  status: DrillStatus,
  user: number,
): string {
  // Today's drill — no date params (current state).
  const params = new URLSearchParams();
  if (source !== "all") params.set("source", source);
  if (status !== "all") params.set("status", status);
  params.set("user", String(user));
  return `/sales/customer-care/customers?${params.toString()}`;
}

function buildMadeDrillHref(
  source: string,
  user: number,
  fromIso: string,
  toIso: string,
): string {
  const params = new URLSearchParams();
  if (source !== "all") params.set("source", source);
  params.set("status", "made");
  params.set("user", String(user));
  params.set("from", fromIso);
  params.set("to", toIso);
  return `/sales/customer-care/customers?${params.toString()}`;
}

function num(n: number, tone?: "danger" | "success" | "info") {
  const cls =
    tone === "danger"
      ? "text-destructive"
      : tone === "success"
        ? "text-success"
        : tone === "info"
          ? "text-info"
          : "text-foreground";
  return (
    <span className={`tabular-nums ${cls}`}>{formatNumber(n)}</span>
  );
}

function LinkCell({
  href,
  children,
  tone,
}: {
  href: string;
  children: React.ReactNode;
  tone?: "danger" | "success" | "info";
}) {
  const cls =
    tone === "danger"
      ? "tabular-nums text-destructive hover:underline"
      : tone === "success"
        ? "tabular-nums text-success hover:underline"
        : tone === "info"
          ? "tabular-nums text-info hover:underline"
          : "tabular-nums text-foreground hover:underline";
  return (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}

function DisplayCell({
  value,
  tone,
}: {
  value: number;
  tone?: "danger" | "success" | "info";
}) {
  return num(value, tone);
}

function PeriodHeader({ p, span }: { p: Period; span: number }) {
  return (
    <TableHead colSpan={span} className="text-center">
      <div className="font-semibold">{p.label}</div>
      <div className="text-xs font-normal text-muted-foreground">
        {p.fromIso === p.toIso ? p.fromIso : `${p.fromIso} ↔ ${p.toIso}`}
      </div>
    </TableHead>
  );
}

function metricLabels(): Array<{
  key: keyof Bucket;
  label: string;
  tone?: "danger" | "success" | "info";
}> {
  return [
    { key: "total", label: "Total" },
    { key: "waiting", label: "Wait", tone: "danger" },
    { key: "inCriteria", label: "InC", tone: "success" },
    { key: "made", label: "Made", tone: "info" },
  ];
}

export default async function ByPeriodPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = ByPeriodFilterSchema.parse(raw);

  let result: Awaited<ReturnType<typeof getByPeriodStats>> | null = null;
  let dbError: string | null = null;
  try {
    result = await getByPeriodStats(filter);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  const labels = metricLabels();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            ดูแลลูกค้า · เปรียบเทียบช่วงเวลา
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            แต่ละ Sales: วันนี้ · เมื่อวาน · เดือนที่แล้ว
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            <strong className="text-foreground">วันนี้</strong> = live ·{" "}
            <strong className="text-foreground">เมื่อวาน / เดือนที่แล้ว</strong>{" "}
            = อ่านจาก <code>recall_daily_rollup</code> · drill-down ทำได้แค่
            "Made" สำหรับช่วงอดีต
          </p>
        </div>
        <SourceFilter source={filter.source} />
      </div>

      {dbError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">DB query failed</p>
          <p className="mt-1 break-all font-mono text-xs">{dbError}</p>
        </div>
      ) : null}

      {result ? (
        <Card className="px-6">
          {result.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">ไม่มีข้อมูล</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead rowSpan={2} className="align-bottom">
                    พนักงานขาย
                  </TableHead>
                  <PeriodHeader p={result.periods.today} span={4} />
                  <PeriodHeader p={result.periods.yesterday} span={4} />
                  <PeriodHeader p={result.periods.lastMonth} span={4} />
                </TableRow>
                <TableRow>
                  {(["today", "yesterday", "lastMonth"] as const).map(
                    (period) =>
                      labels.map((m) => (
                        <TableHead
                          key={`${period}-${m.key}`}
                          className="text-right text-xs uppercase"
                        >
                          {m.label}
                        </TableHead>
                      )),
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.rows.map((u) => (
                  <TableRow key={u.userId}>
                    <TableCell>
                      <div className="font-medium">{u.fullName}</div>
                      <div className="text-xs text-muted-foreground">
                        {u.username}
                      </div>
                    </TableCell>

                    {/* Today — all 4 cells clickable */}
                    {labels.map((m) => {
                      const status: DrillStatus =
                        m.key === "total"
                          ? "all"
                          : m.key === "waiting"
                            ? "waiting"
                            : m.key === "inCriteria"
                              ? "in_criteria"
                              : "made";
                      return (
                        <TableCell
                          key={`today-${m.key}`}
                          className="text-right"
                        >
                          <LinkCell
                            href={buildLiveDrillHref(
                              filter.source,
                              status,
                              u.userId,
                            )}
                            tone={m.tone}
                          >
                            {formatNumber(u.today[m.key])}
                          </LinkCell>
                        </TableCell>
                      );
                    })}

                    {/* Yesterday — only "Made" clickable */}
                    {labels.map((m) => {
                      const value = u.yesterday[m.key];
                      return (
                        <TableCell
                          key={`yesterday-${m.key}`}
                          className="text-right"
                        >
                          {m.key === "made" ? (
                            <LinkCell
                              href={buildMadeDrillHref(
                                filter.source,
                                u.userId,
                                result!.periods.yesterday.fromIso,
                                result!.periods.yesterday.toIso,
                              )}
                              tone="info"
                            >
                              {formatNumber(value)}
                            </LinkCell>
                          ) : (
                            <DisplayCell value={value} tone={m.tone} />
                          )}
                        </TableCell>
                      );
                    })}

                    {/* Last month — only "Made" clickable */}
                    {labels.map((m) => {
                      const value = u.lastMonth[m.key];
                      return (
                        <TableCell
                          key={`lastMonth-${m.key}`}
                          className="text-right"
                        >
                          {m.key === "made" ? (
                            <LinkCell
                              href={buildMadeDrillHref(
                                filter.source,
                                u.userId,
                                result!.periods.lastMonth.fromIso,
                                result!.periods.lastMonth.toIso,
                              )}
                              tone="info"
                            >
                              {formatNumber(value)}
                            </LinkCell>
                          ) : (
                            <DisplayCell value={value} tone={m.tone} />
                          )}
                        </TableCell>
                      );
                    })}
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
