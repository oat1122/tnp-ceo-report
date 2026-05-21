"use client";

/**
 * Pricing report filter — wraps the shared `<DateFilter>` (preset tabs +
 * navigation + custom range dialog). Mirrors the pattern in
 * `sales/customer-care/_components/recall-filters.tsx`: preset/offset
 * live in client state; URL only persists `from`/`to`. When the URL has
 * no date params, the default (เดือนนี้) kicks in.
 */

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import {
  DateFilter,
  defaultDateFilterValue,
  type DateFilterValue,
} from "@/components/shared/date-filter";

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function PricingFilters({ from, to }: { from: Date; to: Date }) {
  const router = useRouter();
  const params = useSearchParams();

  const [value, setValue] = useState<DateFilterValue>(() => {
    const hasDateParams = params.has("from") || params.has("to");
    if (hasDateParams) {
      return { preset: "custom", offset: 0, from, to, source: "all" };
    }
    return defaultDateFilterValue();
  });

  const handleChange = (next: DateFilterValue) => {
    setValue(next);

    const sp = new URLSearchParams(params);
    sp.set("from", toInputDate(next.from));
    sp.set("to", toInputDate(next.to));
    router.push(`?${sp.toString()}`);
  };

  return <DateFilter value={value} onChange={handleChange} />;
}
