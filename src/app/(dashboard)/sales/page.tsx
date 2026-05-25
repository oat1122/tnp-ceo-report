/**
 * Sales report — /sales
 *
 * Server Component. Pulls Quoted (quotations) vs Paid (invoices) revenue
 * for the selected date range, plus 4 breakdowns (monthly trend, status,
 * top customers, source). Filters live in URL searchParams.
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
import { formatBaht, formatDate, formatNumber, formatPercent } from "@/lib/format";

import { DateRangeFilter } from "./_components/date-range-filter";
import { RevenueTrendChart } from "./_components/revenue-trend-chart";
import { SalesPersonChart } from "./_components/sales-person-chart";
import { SourceBreakdownChart } from "./_components/source-breakdown-chart";
import { StatusBreakdownChart } from "./_components/status-breakdown-chart";
import {
  getMonthlyTrend,
  getOutstandingReceivables,
  getPreviousPeriodKpis,
  getRevenueBySource,
  getRevenueBySalesPerson,
  getSalesKpis,
  getStatusBreakdown,
  getTopCustomers,
} from "./_queries";
import { SalesFilterSchema } from "./_schemas";

type Tone = "default" | "success" | "muted";

function DeltaBadge({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) return null;
  const delta = (current - previous) / previous;
  const isUp = delta >= 0;
  return (
    <span
      className={`ml-2 inline-flex items-center rounded-full px-1.5 py-0.5 text-xs font-medium tabular-nums ${
        isUp
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "bg-destructive/10 text-destructive"
      }`}
    >
      {isUp ? "▲" : "▼"} {formatPercent(Math.abs(delta))}
    </span>
  );
}

function KpiCard({
  label,
  value,
  hint,
  tone = "default",
  delta,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  delta?: { current: number; previous: number };
}) {
  const valueClass =
    tone === "success"
      ? "text-success"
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
        {delta ? <DeltaBadge current={delta.current} previous={delta.previous} /> : null}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

const STATUS_LABEL: Record<string, string> = {
  pending: "รอชำระ",
  sent: "ส่งแล้ว",
  overdue: "เกินกำหนด",
};

export default async function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = SalesFilterSchema.parse(raw);

  let kpis: Awaited<ReturnType<typeof getSalesKpis>> | null = null;
  let prevKpis: Awaited<ReturnType<typeof getPreviousPeriodKpis>> | null = null;
  let trend: Awaited<ReturnType<typeof getMonthlyTrend>> = [];
  let statuses: Awaited<ReturnType<typeof getStatusBreakdown>> = [];
  let topCustomers: Awaited<ReturnType<typeof getTopCustomers>> = [];
  let bySource: Awaited<ReturnType<typeof getRevenueBySource>> = [];
  let bySalesPerson: Awaited<ReturnType<typeof getRevenueBySalesPerson>> = [];
  let receivables: Awaited<ReturnType<typeof getOutstandingReceivables>> | null = null;
  let dbError: string | null = null;

  try {
    [kpis, prevKpis, trend, statuses, topCustomers, bySource, bySalesPerson, receivables] =
      await Promise.all([
        getSalesKpis(filter),
        getPreviousPeriodKpis(filter),
        getMonthlyTrend(filter),
        getStatusBreakdown(filter),
        getTopCustomers(filter, 10),
        getRevenueBySource(filter),
        getRevenueBySalesPerson(filter),
        getOutstandingReceivables(filter),
      ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">
            Sales Report
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDate(filter.from, "medium")} —{" "}
            {formatDate(filter.to, "medium")}
          </p>
        </div>
        <DateRangeFilter from={filter.from} to={filter.to} />
      </div>

      {dbError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">DB query failed</p>
          <p className="mt-1 break-all font-mono text-xs">{dbError}</p>
        </div>
      ) : null}

      {kpis ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <KpiCard
            label="Quoted revenue"
            value={formatBaht(kpis.quotedTotal)}
            hint={`${formatNumber(kpis.quotedCount)} ใบเสนอราคา`}
            delta={prevKpis ? { current: kpis.quotedTotal, previous: prevKpis.quotedTotal } : undefined}
          />
          <KpiCard
            label="Paid revenue"
            value={formatBaht(kpis.paidTotal)}
            hint={`${formatNumber(kpis.paidCount)} ใบแจ้งหนี้`}
            tone="success"
            delta={prevKpis ? { current: kpis.paidTotal, previous: prevKpis.paidTotal } : undefined}
          />
          <KpiCard
            label="Paid / Quoted"
            value={formatPercent(kpis.paidRate)}
            hint="สัดส่วนที่แปลงเป็นเงินสด"
            tone="muted"
            delta={prevKpis ? { current: kpis.paidRate, previous: prevKpis.paidRate } : undefined}
          />
          <KpiCard
            label="Quotations"
            value={formatNumber(kpis.quotedCount)}
            hint="active statuses เท่านั้น"
            tone="muted"
            delta={prevKpis ? { current: kpis.quotedCount, previous: prevKpis.quotedCount } : undefined}
          />
          {receivables ? (
            <KpiCard
              label="Outstanding"
              value={formatBaht(receivables.outstanding)}
              hint={`${formatNumber(receivables.count)} invoices · ${formatNumber(receivables.overdueCount)} overdue`}
              tone={receivables.overdueCount > 0 ? "default" : "muted"}
            />
          ) : null}
        </section>
      ) : null}

      {kpis ? (
        <Card className="px-6">
          <div>
            <h2 className="text-lg font-medium">Monthly trend</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Quoted vs Paid — group by เดือน
            </p>
          </div>
          <RevenueTrendChart data={trend} />
        </Card>
      ) : null}

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {kpis ? (
          <Card className="px-6">
            <div>
              <h2 className="text-lg font-medium">By quotation status</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                รวมทุก status (ไม่กรอง)
              </p>
            </div>
            <StatusBreakdownChart data={statuses} />
          </Card>
        ) : null}

        {kpis ? (
          <Card className="px-6">
            <div>
              <h2 className="text-lg font-medium">By customer source</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                paid revenue แยกตาม channel
              </p>
            </div>
            <SourceBreakdownChart data={bySource} />
          </Card>
        ) : null}
      </section>

      {kpis ? (
        <Card className="px-6">
          <div>
            <h2 className="text-lg font-medium">Sales performance</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              paid revenue แยกตาม sales ผู้ดูแลลูกค้า
            </p>
          </div>
          <SalesPersonChart data={bySalesPerson} />
        </Card>
      ) : null}

      {receivables && receivables.items.length > 0 ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">Outstanding receivables</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Remaining</TableHead>
                <TableHead className="text-right">Due date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {receivables.items.map((item) => (
                <TableRow key={item.number}>
                  <TableCell className="font-mono text-xs">{item.number}</TableCell>
                  <TableCell>{item.customerCompany}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        item.status === "overdue"
                          ? "bg-destructive/10 text-destructive"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {STATUS_LABEL[item.status] ?? item.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatBaht(item.remaining)}
                  </TableCell>
                  <TableCell className="text-right text-sm tabular-nums">
                    {item.dueDate ? formatDate(item.dueDate, "short") : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : null}

      {kpis ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">Top 10 customers (paid)</h2>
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
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Paid revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topCustomers.map((c, i) => (
                  <TableRow key={c.customerId ?? `row-${i}`}>
                    <TableCell className="text-muted-foreground">
                      {i + 1}
                    </TableCell>
                    <TableCell>{c.customerCompany}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(c.count)}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {formatBaht(c.total)}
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
