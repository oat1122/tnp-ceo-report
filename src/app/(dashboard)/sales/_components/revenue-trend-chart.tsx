"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatBahtCompact } from "@/lib/format";

type Point = { month: string; quoted: number; paid: number };

const config = {
  quoted: { label: "Quoted", color: "var(--chart-1)" },
  paid: { label: "Paid", color: "var(--chart-4)" },
} satisfies ChartConfig;

export function RevenueTrendChart({ data }: { data: Point[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
        ไม่มีข้อมูลในช่วงที่เลือก
      </div>
    );
  }

  return (
    <ChartContainer config={config} className="h-[280px] w-full">
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis
          tick={{ fontSize: 12 }}
          tickFormatter={(v: number) => formatBahtCompact(v)}
          width={60}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(v) => formatBahtCompact(Number(v ?? 0))}
              labelFormatter={(l) => `เดือน ${l}`}
            />
          }
        />
        <Line
          type="monotone"
          dataKey="quoted"
          stroke="var(--color-quoted)"
          strokeWidth={2}
          dot={{ r: 3 }}
          name="quoted"
        />
        <Line
          type="monotone"
          dataKey="paid"
          stroke="var(--color-paid)"
          strokeWidth={2}
          dot={{ r: 3 }}
          name="paid"
        />
      </LineChart>
    </ChartContainer>
  );
}
