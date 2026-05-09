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

type Point = {
  snapshotDate: string;
  overdue: number;
  inCriteria: number;
  recallsMade: number;
};

const config = {
  overdue: { label: "รอกด Recall", color: "var(--destructive)" },
  inCriteria: { label: "อยู่ในเกณฑ์", color: "var(--success)" },
  recallsMade: { label: "กด Recall", color: "var(--info)" },
} satisfies ChartConfig;

export function RecallTrendChart({ data }: { data: Point[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-[320px] items-center justify-center text-sm text-muted-foreground">
        ยังไม่มีข้อมูล rollup ในช่วงนี้ — รอ /api/cron/recall-rollup รันครั้งแรก
      </div>
    );
  }

  return (
    <ChartContainer config={config} className="h-[320px] w-full">
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="snapshotDate" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 12 }} width={50} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Line
          type="monotone"
          dataKey="overdue"
          stroke="var(--color-overdue)"
          strokeWidth={2}
          dot={{ r: 2 }}
          name="overdue"
        />
        <Line
          type="monotone"
          dataKey="inCriteria"
          stroke="var(--color-inCriteria)"
          strokeWidth={2}
          dot={{ r: 2 }}
          name="inCriteria"
        />
        <Line
          type="monotone"
          dataKey="recallsMade"
          stroke="var(--color-recallsMade)"
          strokeWidth={2}
          strokeDasharray="4 2"
          dot={{ r: 2 }}
          name="recallsMade"
        />
      </LineChart>
    </ChartContainer>
  );
}
