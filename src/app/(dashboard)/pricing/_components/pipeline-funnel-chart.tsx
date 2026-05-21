"use client";

import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

type Row = { status: string; count: number };

const config = {
  count: { label: "PR", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function PipelineFunnelChart({ data }: { data: Row[] }) {
  if (data.length === 0 || data.every((d) => d.count === 0)) {
    return (
      <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
        ไม่มีข้อมูลในช่วงที่เลือก
      </div>
    );
  }

  return (
    <ChartContainer config={config} className="h-[260px] w-full">
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 8, right: 32, bottom: 0, left: 8 }}
      >
        <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis type="number" tick={{ fontSize: 12 }} />
        <YAxis
          type="category"
          dataKey="status"
          tick={{ fontSize: 12 }}
          width={120}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(v) => `${formatNumber(Number(v ?? 0))} ใบ`}
            />
          }
        />
        <Bar dataKey="count" fill="var(--color-count)" radius={[0, 4, 4, 0]}>
          <LabelList
            dataKey="count"
            position="right"
            className="fill-foreground tabular-nums"
            fontSize={11}
            formatter={(v: unknown) => formatNumber(Number(v ?? 0))}
          />
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
