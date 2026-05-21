"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

type Point = { month: string; created: number; converted: number };

const config = {
  created: { label: "สร้างใหม่", color: "var(--chart-1)" },
  converted: { label: "แปลงเป็น Quotation", color: "var(--chart-4)" },
} satisfies ChartConfig;

export function VolumeTrendChart({ data }: { data: Point[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
        ไม่มีข้อมูลในช่วงที่เลือก
      </div>
    );
  }

  return (
    <ChartContainer config={config} className="h-[280px] w-full">
      <ComposedChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} />
        <YAxis
          tick={{ fontSize: 12 }}
          tickFormatter={(v: number) => formatNumber(v)}
          width={50}
          allowDecimals={false}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(v) => `${formatNumber(Number(v ?? 0))} ใบ`}
              labelFormatter={(l) => `เดือน ${l}`}
            />
          }
        />
        <Bar
          dataKey="created"
          fill="var(--color-created)"
          radius={[4, 4, 0, 0]}
          name="created"
        />
        <Line
          type="monotone"
          dataKey="converted"
          stroke="var(--color-converted)"
          strokeWidth={2}
          dot={{ r: 3 }}
          name="converted"
        />
      </ComposedChart>
    </ChartContainer>
  );
}
