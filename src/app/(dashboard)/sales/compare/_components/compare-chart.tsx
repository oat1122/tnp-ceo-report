"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

type Datum = {
  label: string;
  total: number;
  waiting: number;
  inCriteria: number;
  made: number;
  created: number;
};

const config = {
  total: { label: "Total", color: "var(--chart-3)" },
  waiting: { label: "Waiting", color: "var(--destructive)" },
  inCriteria: { label: "In criteria", color: "var(--success)" },
  made: { label: "Made", color: "var(--info)" },
  created: { label: "Created", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function CompareChart({ data }: { data: Datum[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-[320px] items-center justify-center text-sm text-muted-foreground">
        เพิ่ม slot อย่างน้อย 1 รายการ แล้วกด Apply เพื่อเปรียบเทียบ
      </div>
    );
  }

  return (
    <ChartContainer config={config} className="h-[360px] w-full">
      <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} />
        <YAxis tick={{ fontSize: 12 }} width={40} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Legend
          wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
          iconType="square"
        />
        <Bar dataKey="total" fill="var(--color-total)" radius={[3, 3, 0, 0]} />
        <Bar dataKey="waiting" fill="var(--color-waiting)" radius={[3, 3, 0, 0]} />
        <Bar
          dataKey="inCriteria"
          fill="var(--color-inCriteria)"
          radius={[3, 3, 0, 0]}
        />
        <Bar dataKey="made" fill="var(--color-made)" radius={[3, 3, 0, 0]} />
        <Bar
          dataKey="created"
          fill="var(--color-created)"
          radius={[3, 3, 0, 0]}
        />
      </BarChart>
    </ChartContainer>
  );
}
