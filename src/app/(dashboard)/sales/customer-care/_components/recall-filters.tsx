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

import { RECALL_SOURCES, type RecallSource } from "../_schemas";

const SOURCE_LABEL: Record<RecallSource, string> = {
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

export function RecallFilters({
  from,
  to,
  source,
}: {
  from: Date;
  to: Date;
  source: RecallSource;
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
        <Label htmlFor="recall-from" className="text-xs text-muted-foreground">
          From
        </Label>
        <Input
          id="recall-from"
          type="date"
          defaultValue={toInputDate(from)}
          onChange={(e) => update("from", e.target.value)}
          className="w-40"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="recall-to" className="text-xs text-muted-foreground">
          To
        </Label>
        <Input
          id="recall-to"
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
            {RECALL_SOURCES.map((s) => (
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
