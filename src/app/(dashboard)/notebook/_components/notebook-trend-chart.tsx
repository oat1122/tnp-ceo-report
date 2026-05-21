"use client";

import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

type Point = { day: string; activities: number };

/** Subset of Recharts' CategoricalChartState — only what we need on click. */
type ChartClickState = {
  activeLabel?: string | number;
  activePayload?: Array<{ payload?: Point }>;
};

const config = {
  activities: { label: "Activities", color: "var(--chart-5)" },
} satisfies ChartConfig;

/**
 * Click any dot / area / x-axis tick → drill into the activities list
 * for that single day, opening the dialog (parent layout intercepts the
 * `/notebook/list?type=activities&from=DAY&to=DAY` route).
 *
 * `workflow` is forwarded so the drill preserves the page-level filter.
 */
export function NotebookTrendChart({
  data,
  workflow,
}: {
  data: Point[];
  workflow: string;
}) {
  const router = useRouter();

  const handleClick = (state: ChartClickState) => {
    const day =
      (typeof state?.activeLabel === "string" ? state.activeLabel : null) ??
      state?.activePayload?.[0]?.payload?.day;
    if (!day) return;

    const params = new URLSearchParams();
    params.set("type", "activities");
    params.set("from", day);
    params.set("to", day);
    if (workflow !== "all") params.set("workflow", workflow);
    router.push(`/notebook/list?${params.toString()}`);
  };

  if (data.length === 0) {
    return (
      <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
        ไม่มี activity ในช่วงนี้
      </div>
    );
  }

  return (
    <ChartContainer
      config={config}
      className="h-[280px] w-full cursor-pointer"
    >
      <AreaChart
        data={data}
        margin={{ top: 8, right: 16, bottom: 0, left: 8 }}
        onClick={handleClick}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 12 }} width={40} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          type="monotone"
          dataKey="activities"
          stroke="var(--color-activities)"
          fill="var(--color-activities)"
          fillOpacity={0.2}
          strokeWidth={2}
          dot={{ r: 2 }}
          activeDot={{ r: 5 }}
          name="activities"
        />
      </AreaChart>
    </ChartContainer>
  );
}
