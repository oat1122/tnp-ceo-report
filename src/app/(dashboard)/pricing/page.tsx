/**
 * Pricing report — /pricing
 *
 * Server Component. Pricing Request (PR) funnel + 12-month volume trend +
 * live aging backlog + top customers + sales-rep performance for the
 * selected date range. Filters live in URL searchParams.
 *
 * Plan: doc/pricing-report-plan.md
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
import {
  formatBaht,
  formatDate,
  formatNumber,
  formatPercent,
} from "@/lib/format";

import { AgingBucketsChart } from "./_components/aging-buckets-chart";
import { PipelineFunnelChart } from "./_components/pipeline-funnel-chart";
import { PricingFilters } from "./_components/pricing-filters";
import { VolumeTrendChart } from "./_components/volume-trend-chart";
import {
  getAgingBuckets,
  getFunnelSnapshot,
  getPricingKpis,
  getSalesPerformance,
  getTopCustomers,
  getVolumeTrend,
} from "./_queries";
import { PricingFilterSchema } from "./_schemas";

type Tone = "default" | "success" | "muted" | "warn";

function KpiCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
}) {
  const valueClass =
    tone === "success"
      ? "text-success"
      : tone === "warn"
        ? "text-destructive"
        : tone === "muted"
          ? "text-muted-foreground"
          : "text-foreground";

  return (
    <Card className="gap-1 px-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={`text-2xl font-semibold tabular-nums ${valueClass}`}>
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

export default async function PricingReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = PricingFilterSchema.parse(raw);

  // Run each query independently so one failure doesn't blank the whole page,
  // and we can see WHICH query (and its actual mysql2 error) is failing.
  // Drizzle wraps the mysql2 error as `err.cause` — surface that too.
  type QueryError = { name: string; message: string; cause: string | null };
  const dbErrors: QueryError[] = [];
  const captureError =
    <T,>(name: string, fallback: T) =>
    (err: unknown): T => {
      const e = err as {
        message?: string;
        cause?: { message?: string; code?: string; sqlMessage?: string };
      };
      const causeMsg = e?.cause
        ? [e.cause.code, e.cause.sqlMessage ?? e.cause.message]
            .filter(Boolean)
            .join(": ")
        : null;
      dbErrors.push({
        name,
        message: e?.message ?? String(err),
        cause: causeMsg,
      });
      return fallback;
    };

  type Kpis = Awaited<ReturnType<typeof getPricingKpis>>;
  const [kpis, funnel, trend, aging, topCustomers, salesPerf] = await Promise.all([
    getPricingKpis(filter).catch(
      captureError<Kpis | null>("getPricingKpis", null),
    ),
    getFunnelSnapshot(filter).catch(captureError("getFunnelSnapshot", [])),
    getVolumeTrend(filter).catch(captureError("getVolumeTrend", [])),
    getAgingBuckets().catch(captureError("getAgingBuckets", [])),
    getTopCustomers(filter, 10).catch(captureError("getTopCustomers", [])),
    getSalesPerformance(filter, 20).catch(
      captureError("getSalesPerformance", []),
    ),
  ]);

  const overdueCount =
    aging.find((b) => b.bucket === ">14")?.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Pricing Report
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pricing Request funnel · pipeline conversion · sales performance
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            ช่วง: {formatDate(filter.from, "medium")} —{" "}
            {formatDate(filter.to, "medium")}
          </p>
        </div>
        <PricingFilters from={filter.from} to={filter.to} />
      </div>

      {dbErrors.length > 0 ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">
            DB query failed ({dbErrors.length} of 6 queries)
          </p>
          {dbErrors.map((e, i) => (
            <details key={i} className="mt-2">
              <summary className="cursor-pointer font-medium">
                {e.name}
                {e.cause ? ` — ${e.cause}` : ""}
              </summary>
              <p className="mt-1 break-all font-mono text-xs whitespace-pre-wrap">
                {e.message}
              </p>
            </details>
          ))}
        </div>
      ) : null}

      {kpis ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="PR ใหม่ในช่วง"
            value={formatNumber(kpis.createdCount)}
            hint="คำขอราคาที่สร้างขึ้น"
          />
          <KpiCard
            label="แปลงเป็น Quotation"
            value={formatNumber(kpis.convertedCount)}
            hint={formatBaht(kpis.allocatedTotal) + " allocated"}
            tone="success"
          />
          <KpiCard
            label="Conversion Rate"
            value={formatPercent(kpis.conversionRate)}
            hint="PR → Quotation"
            tone="muted"
          />
          <KpiCard
            label="ค้างที่ฝ่ายราคา (ตอนนี้)"
            value={formatNumber(kpis.pendingCount)}
            hint="snapshot — ไม่นับช่วงวันที่"
            tone={kpis.pendingCount > 0 ? "warn" : "muted"}
          />
        </section>
      ) : null}

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {kpis ? (
          <Card className="px-6">
            <div>
              <h2 className="text-lg font-medium">Pipeline Funnel</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                จำนวน PR ในแต่ละสถานะ — เฉพาะที่สร้างในช่วงวันที่
              </p>
            </div>
            <PipelineFunnelChart data={funnel} />
          </Card>
        ) : null}

        {kpis ? (
          <Card className="px-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium">Aging — PR ที่ค้าง</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  PR ที่ยัง &ldquo;รอทำราคา / แก้ไขรอทำราคา&rdquo; ตอนนี้ —
                  bucket ตามวันที่สร้าง (snapshot สด)
                </p>
              </div>
              {overdueCount > 0 ? (
                <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive">
                  {formatNumber(overdueCount)} ใบ &gt; 14 วัน
                </span>
              ) : null}
            </div>
            <AgingBucketsChart data={aging} />
          </Card>
        ) : null}
      </section>

      {kpis ? (
        <Card className="px-6">
          <div>
            <h2 className="text-lg font-medium">Volume Trend</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              PR ใหม่ (bar) vs PR ที่ปิดเป็น Quotation (line) — group by เดือน
            </p>
          </div>
          <VolumeTrendChart data={trend} />
        </Card>
      ) : null}

      {kpis ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">Top 10 customers (PR volume)</h2>
          {topCustomers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              ไม่มีข้อมูลในช่วงที่เลือก
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">PRs</TableHead>
                  <TableHead className="text-right">Quotations</TableHead>
                  <TableHead className="text-right">Allocated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCustomers.map((c, i) => (
                  <TableRow key={c.customerId ?? `row-${i}`}>
                    <TableCell className="text-muted-foreground">
                      {i + 1}
                    </TableCell>
                    <TableCell>{c.customerLabel}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(c.prCount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(c.quotationCount)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {c.allocatedTotal > 0
                        ? formatBaht(c.allocatedTotal)
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      ) : null}

      {kpis ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">Sales rep performance</h2>
          {salesPerf.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              ไม่มีข้อมูลในช่วงที่เลือก
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Sales</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">PRs</TableHead>
                  <TableHead className="text-right">Converted</TableHead>
                  <TableHead className="text-right">Conv. rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {salesPerf.map((s, i) => (
                  <TableRow key={s.userUuid ?? `row-${i}`}>
                    <TableCell className="text-muted-foreground">
                      {i + 1}
                    </TableCell>
                    <TableCell>{s.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {s.role}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(s.prCount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(s.convertedCount)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatPercent(s.conversionRate)}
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
