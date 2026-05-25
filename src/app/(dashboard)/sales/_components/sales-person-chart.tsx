"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatBahtCompact } from "@/lib/format";

type Row = { userId: number; name: string; nickname: string; total: number; count: number };

const config = {
  total: { label: "Paid revenue", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function SalesPersonChart({ data }: { data: Row[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
        ไม่มีข้อมูล
      </div>
    );
  }

  const chartData = data.map((d) => ({
    label: d.nickname || d.name,
    total: d.total,
    count: d.count,
  }));

  return (
    <ChartContainer config={config} className="h-[300px] w-full">
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis
          type="number"
          tick={{ fontSize: 12 }}
          tickFormatter={(v: number) => formatBahtCompact(v)}
        />
        <YAxis
          type="category"
          dataKey="label"
          tick={{ fontSize: 12 }}
          width={80}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(v) => formatBahtCompact(Number(v ?? 0))}
            />
          }
        />
        <Bar dataKey="total" fill="var(--color-total)" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
