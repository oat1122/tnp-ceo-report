"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function DateRangeFilter({ from, to }: { from: Date; to: Date }) {
  const router = useRouter();
  const params = useSearchParams();

  const update = (key: "from" | "to", value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`?${next.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
          From
        </Label>
        <Input
          id="filter-from"
          type="date"
          defaultValue={toInputDate(from)}
          onChange={(e) => update("from", e.target.value)}
          className="w-40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-to" className="text-xs text-muted-foreground">
          To
        </Label>
        <Input
          id="filter-to"
          type="date"
          defaultValue={toInputDate(to)}
          onChange={(e) => update("to", e.target.value)}
          className="w-40"
        />
      </div>
    </div>
  );
}
