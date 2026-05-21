"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import {
  DateFilter,
  defaultDateFilterValue,
  type DateFilterValue,
} from "@/components/shared/date-filter";

import { TREND_SOURCES, type TrendSource } from "../_schemas";

const SOURCE_LABEL: Record<TrendSource, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

const SOURCE_OPTIONS = TREND_SOURCES.map((s) => ({
  value: s,
  label: SOURCE_LABEL[s],
}));

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function TrendFilters({
  from,
  to,
  source,
}: {
  from: Date;
  to: Date;
  source: TrendSource;
}) {
  const router = useRouter();
  const params = useSearchParams();

  // URL only persists from/to/source — preset/offset live in client state.
  // No date params in URL → schema default (last 90 days) → show as "custom".
  const [value, setValue] = useState<DateFilterValue>(() => {
    const hasDateParams = params.has("from") || params.has("to");
    if (hasDateParams) {
      return { preset: "custom", offset: 0, from, to, source };
    }
    return { ...defaultDateFilterValue(source), preset: "custom", from, to };
  });

  const handleChange = (next: DateFilterValue) => {
    setValue(next);

    const sp = new URLSearchParams(params);
    sp.set("from", toInputDate(next.from));
    sp.set("to", toInputDate(next.to));
    if (next.source === "all") sp.delete("source");
    else sp.set("source", next.source);
    router.push(`?${sp.toString()}`);
  };

  return (
    <DateFilter value={value} onChange={handleChange} sources={SOURCE_OPTIONS} />
  );
}
