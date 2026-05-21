"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

type Row = { bucket: string; count: number };

const BUCKET_LABEL: Record<string, string> = {
  "<3": "< 3 วัน",
  "3-7": "3–7 วัน",
  "7-14": "7–14 วัน",
  ">14": "> 14 วัน",
};

// Cooler → warmer: green → yellow → orange → red. The >14 bucket is the
// alarm — same warning color the rest of shadcn uses for destructive state.
const BUCKET_COLOR: Record<string, string> = {
  "<3": "var(--chart-2)",
  "3-7": "var(--chart-3)",
  "7-14": "var(--chart-4)",
  ">14": "var(--destructive)",
};

const config = {
  count: { label: "PR ที่ค้าง" },
} satisfies ChartConfig;

export function AgingBucketsChart({ data }: { data: Row[] }) {
  const chartData = data.map((d) => ({
    label: BUCKET_LABEL[d.bucket] ?? d.bucket,
    bucket: d.bucket,
    count: d.count,
  }));

  if (chartData.every((d) => d.count === 0)) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        ไม่มี PR ค้างในระบบ
      </div>
    );
  }

  return (
    <ChartContainer config={config} className="h-[220px] w-full">
      <BarChart data={chartData} margin={{ top: 16, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
        <YAxis
          tick={{ fontSize: 12 }}
          tickFormatter={(v: number) => formatNumber(v)}
          width={40}
          allowDecimals={false}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(v) => `${formatNumber(Number(v ?? 0))} ใบ`}
            />
          }
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {chartData.map((entry) => (
            <Cell
              key={entry.bucket}
              fill={BUCKET_COLOR[entry.bucket] ?? "var(--chart-1)"}
            />
          ))}
          <LabelList
            dataKey="count"
            position="top"
            className="fill-foreground tabular-nums"
            fontSize={11}
            formatter={(v: unknown) => formatNumber(Number(v ?? 0))}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
