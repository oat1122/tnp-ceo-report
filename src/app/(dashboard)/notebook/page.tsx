/**
 * Notebook report — `/notebook`
 *
 * CEO altitude: how active is the sales team in the CRM, and how are
 * queued leads moving through claimed → converted?
 *
 * Layout:
 *   - 4 KPI cards (activities / active users / claimed / converted+%)
 *   - Daily activity trend chart (defaults to last 30 days)
 *   - Top-10 sales by activity (with claim/convert breakdown)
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
import { formatDate, formatNumber, formatPercent } from "@/lib/format";

import { NotebookFilters } from "./_components/notebook-filters";
import { NotebookTrendChart } from "./_components/notebook-trend-chart";
import {
  getNotebookByUser,
  getNotebookDailyTrend,
  getNotebookKpis,
} from "./_queries";
import type { NotebookFilter } from "./_schemas";
import { NotebookFilterSchema } from "./_schemas";
import type { NotebookListType } from "./list/_queries";

const WORKFLOW_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  standard: "Standard",
  lead_queue: "Lead queue",
};

type Tone = "default" | "success" | "info" | "muted";

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildDrillHref(
  filter: NotebookFilter,
  type: NotebookListType,
): string {
  const params = new URLSearchParams();
  params.set("type", type);
  params.set("from", toInputDate(filter.from));
  params.set("to", toInputDate(filter.to));
  if (filter.workflow !== "all") params.set("workflow", filter.workflow);
  return `/notebook/list?${params.toString()}`;
}

function KpiCard({
  label,
  value,
  hint,
  tone = "default",
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  href?: string;
}) {
  const valueClass =
    tone === "success"
      ? "text-success"
      : tone === "info"
        ? "text-info"
        : tone === "muted"
          ? "text-muted-foreground"
          : "text-foreground";

  const card = (
    <Card
      className={`gap-1 px-4 ${href ? "transition-colors group-hover:bg-accent" : ""}`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className={`text-2xl font-semibold tabular-nums ${valueClass}`}>
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );

  if (!href) return card;

  return (
    <Link
      href={href}
      className="group rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {card}
    </Link>
  );
}

export default async function NotebookReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = NotebookFilterSchema.parse(raw);

  let kpis: Awaited<ReturnType<typeof getNotebookKpis>> | null = null;
  let trend: Awaited<ReturnType<typeof getNotebookDailyTrend>> = [];
  let byUser: Awaited<ReturnType<typeof getNotebookByUser>> = [];
  let dbError: string | null = null;

  try {
    [kpis, trend, byUser] = await Promise.all([
      getNotebookKpis(filter),
      getNotebookDailyTrend(filter),
      getNotebookByUser(filter, 10),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Notebook · CRM activity
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ความเคลื่อนไหวของทีม + funnel ของ lead queue (claimed → converted)
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            ช่วง: {formatDate(filter.from, "medium")} —{" "}
            {formatDate(filter.to, "medium")} · Workflow:{" "}
            {WORKFLOW_LABEL[filter.workflow] ?? filter.workflow}
          </p>
        </div>
        <NotebookFilters
          from={filter.from}
          to={filter.to}
          workflow={filter.workflow}
        />
      </div>

      {dbError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">DB query failed</p>
          <p className="mt-1 break-all font-mono text-xs">{dbError}</p>
        </div>
      ) : null}

      {kpis ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Activities"
            value={formatNumber(kpis.activities)}
            hint="created + updated · เว้น personal_activity"
            href={buildDrillHref(filter, "activities")}
          />
          <KpiCard
            label="Active users"
            value={formatNumber(kpis.activeUsers)}
            hint="distinct ผู้ใช้ที่กระทำ activity"
            tone="muted"
          />
          <KpiCard
            label="Leads claimed"
            value={formatNumber(kpis.leadsClaimed)}
            hint="lead_queue · nb_claimed_at ในช่วง"
            tone="info"
            href={buildDrillHref(filter, "claimed")}
          />
          <KpiCard
            label="Leads converted"
            value={formatNumber(kpis.leadsConverted)}
            hint={`Conversion ${formatPercent(kpis.conversionRate)} · converted ÷ claimed`}
            tone="success"
            href={buildDrillHref(filter, "converted")}
          />
        </section>
      ) : null}

      {kpis ? (
        <Card className="px-6">
          <div>
            <h2 className="text-lg font-medium">Daily activity trend</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              จำนวน notebook_histories (created+updated) ต่อวัน
            </p>
          </div>
          <NotebookTrendChart data={trend} workflow={filter.workflow} />
        </Card>
      ) : null}

      {kpis ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">Top 10 sales by activity</h2>
          {byUser.length === 0 ? (
            <p className="text-sm text-muted-foreground">ไม่มี activity ในช่วงนี้</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>พนักงาน</TableHead>
                  <TableHead className="text-right">Activities</TableHead>
                  <TableHead className="text-right text-info">
                    Leads claimed
                  </TableHead>
                  <TableHead className="text-right text-success">
                    Leads converted
                  </TableHead>
                  <TableHead className="text-right">Conv. %</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byUser.map((u) => (
                  <TableRow key={u.userId}>
                    <TableCell>
                      <div className="font-medium">{u.fullName}</div>
                      <div className="text-xs text-muted-foreground">
                        {u.username}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(u.activityCount)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-info">
                      {formatNumber(u.leadsClaimed)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-success">
                      {formatNumber(u.leadsConverted)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {u.leadsClaimed > 0
                        ? formatPercent(u.conversionRate)
                        : "—"}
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
