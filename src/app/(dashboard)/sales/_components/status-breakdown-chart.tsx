"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatBahtCompact } from "@/lib/format";

type Row = { status: string; count: number; total: number };

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  pending_review: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  sent: "Sent",
  completed: "Completed",
};

const config = {
  total: { label: "Total", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function StatusBreakdownChart({ data }: { data: Row[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-[240px] items-center justify-center text-sm text-muted-foreground">
        ไม่มีข้อมูล
      </div>
    );
  }

  const chartData = data.map((d) => ({
    label: STATUS_LABEL[d.status] ?? d.status,
    count: d.count,
    total: d.total,
  }));

  return (
    <ChartContainer config={config} className="h-[240px] w-full">
      <BarChart data={chartData} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
        <YAxis
          tick={{ fontSize: 12 }}
          tickFormatter={(v: number) => formatBahtCompact(v)}
          width={60}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(v) => formatBahtCompact(Number(v ?? 0))}
            />
          }
        />
        <Bar dataKey="total" fill="var(--color-total)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
