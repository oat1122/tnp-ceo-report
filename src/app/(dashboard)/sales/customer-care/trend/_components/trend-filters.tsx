"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { TREND_SOURCES, type TrendSource } from "../_schemas";

const SOURCE_LABEL: Record<TrendSource, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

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

  const update = (key: "from" | "to" | "source", value: string) => {
    const next = new URLSearchParams(params);
    if (!value || (key === "source" && value === "all")) next.delete(key);
    else next.set(key, value);
    router.push(`?${next.toString()}`);
  };

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor="trend-from" className="text-xs text-muted-foreground">
          From
        </Label>
        <Input
          id="trend-from"
          type="date"
          defaultValue={toInputDate(from)}
          onChange={(e) => update("from", e.target.value)}
          className="w-40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="trend-to" className="text-xs text-muted-foreground">
          To
        </Label>
        <Input
          id="trend-to"
          type="date"
          defaultValue={toInputDate(to)}
          onChange={(e) => update("to", e.target.value)}
          className="w-40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label className="text-xs text-muted-foreground">Source</Label>
        <Select value={source} onValueChange={(v) => update("source", v)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {TREND_SOURCES.map((s) => (
              <SelectItem key={s} value={s}>
                {SOURCE_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
