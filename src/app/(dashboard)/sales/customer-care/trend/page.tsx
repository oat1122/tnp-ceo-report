/**
 * Recall trend — `/sales/customer-care/trend`
 *
 * Reads aggregated daily counts from `recall_daily_rollup` (written by
 * /api/cron/recall-rollup) and shows a 90-day trend by default.
 */

import { Card } from "@/components/ui/card";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";

import { RecallTrendChart } from "./_components/recall-trend-chart";
import { TrendFilters } from "./_components/trend-filters";
import { getRecallTrend, getTrendSummary } from "./_queries";
import { TrendFilterSchema } from "./_schemas";

const SOURCE_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

type Tone = "default" | "danger" | "success" | "info";

function StatCard({
  label,
  value,
  delta,
  tone = "default",
  hint,
}: {
  label: string;
  value: string;
  delta?: number;
  tone?: Tone;
  hint?: string;
}) {
  const valueClass =
    tone === "danger"
      ? "text-destructive"
      : tone === "success"
        ? "text-success"
        : tone === "info"
          ? "text-info"
          : "text-foreground";

  // For "danger" metrics (overdue), down is good. For others, up is good.
  const deltaIsGood =
    delta === undefined
      ? null
      : tone === "danger"
        ? delta <= 0
        : delta >= 0;
  const deltaClass =
    deltaIsGood === null
      ? "text-muted-foreground"
      : deltaIsGood
        ? "text-success"
        : "text-destructive";

  return (
    <Card className="gap-1 px-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={`text-2xl font-semibold tabular-nums ${valueClass}`}>
        {value}
      </p>
      {delta !== undefined ? (
        <p className={`text-xs tabular-nums ${deltaClass}`}>
          {delta >= 0 ? "▲" : "▼"} {formatPercent(Math.abs(delta))} WoW
        </p>
      ) : null}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

export default async function RecallTrendPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = TrendFilterSchema.parse(raw);

  let trend: Awaited<ReturnType<typeof getRecallTrend>> = [];
  let summary: Awaited<ReturnType<typeof getTrendSummary>> | null = null;
  let dbError: string | null = null;

  try {
    [trend, summary] = await Promise.all([
      getRecallTrend(filter),
      getTrendSummary(filter),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            แนวโน้ม Recall (Trend)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            อ่านจาก <code>recall_daily_rollup</code> · รายวันที่
            <code className="mx-1">/api/cron/recall-rollup</code>เขียนตอนเที่ยงคืน
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            ช่วง: {formatDate(filter.from, "medium")} —{" "}
            {formatDate(filter.to, "medium")} · Source:{" "}
            {SOURCE_LABEL[filter.source] ?? filter.source}
          </p>
        </div>
        <TrendFilters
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
            label="ลูกค้าทั้งหมด (ล่าสุด)"
            value={formatNumber(summary.latest.total)}
            hint={`ณ ${summary.latest.snapshotDate}`}
          />
          <StatCard
            label="รอกด Recall"
            value={formatNumber(summary.latest.overdue)}
            tone="danger"
            delta={summary.deltaOverdue}
          />
          <StatCard
            label="อยู่ในเกณฑ์"
            value={formatNumber(summary.latest.inCriteria)}
            tone="success"
            delta={summary.deltaInCriteria}
          />
          <StatCard
            label="กด Recall (วันล่าสุด)"
            value={formatNumber(summary.latest.recallsMade)}
            tone="info"
            delta={summary.deltaRecallsMade}
          />
        </section>
      ) : null}

      <Card className="px-6">
        <div>
          <h2 className="text-lg font-medium">แนวโน้มรายวัน</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            แดง = รอกด Recall · เขียว = อยู่ในเกณฑ์ · ฟ้า (เส้นประ) = recall
            ที่ทำในแต่ละวัน
          </p>
        </div>
        <RecallTrendChart data={trend} />
      </Card>
    </div>
  );
}
