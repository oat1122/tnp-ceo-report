"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import {
  DateFilter,
  defaultDateFilterValue,
  type DateFilterValue,
} from "@/components/shared/date-filter";

import { NOTEBOOK_WORKFLOWS, type NotebookWorkflow } from "../_schemas";

const WORKFLOW_LABEL: Record<NotebookWorkflow, string> = {
  all: "ทั้งหมด",
  standard: "Standard",
  lead_queue: "Lead queue",
};

const WORKFLOW_OPTIONS = NOTEBOOK_WORKFLOWS.map((w) => ({
  value: w,
  label: WORKFLOW_LABEL[w],
}));

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function NotebookFilters({
  from,
  to,
  workflow,
}: {
  from: Date;
  to: Date;
  workflow: NotebookWorkflow;
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [value, setValue] = useState<DateFilterValue>(() => {
    const hasDateParams = params.has("from") || params.has("to");
    if (hasDateParams) {
      return { preset: "custom", offset: 0, from, to, source: workflow };
    }
    return { ...defaultDateFilterValue(workflow), preset: "custom", from, to };
  });

  const handleChange = (next: DateFilterValue) => {
    setValue(next);

    const sp = new URLSearchParams(params);
    sp.set("from", toInputDate(next.from));
    sp.set("to", toInputDate(next.to));
    if (next.source === "all") sp.delete("workflow");
    else sp.set("workflow", next.source);
    router.push(`?${sp.toString()}`);
  };

  return (
    <DateFilter
      value={value}
      onChange={handleChange}
      sources={WORKFLOW_OPTIONS}
    />
  );
}
