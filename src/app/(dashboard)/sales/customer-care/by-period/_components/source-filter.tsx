"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { RECALL_SOURCES, type RecallSource } from "../../_schemas";

const SOURCE_LABEL: Record<RecallSource, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

export function SourceFilter({ source }: { source: RecallSource }) {
  const router = useRouter();
  const params = useSearchParams();

  const update = (value: string) => {
    const next = new URLSearchParams(params);
    if (value === "all") next.delete("source");
    else next.set("source", value);
    router.push(`?${next.toString()}`);
  };

  return (
    <div className="flex flex-col gap-1">
      <Label className="text-xs text-muted-foreground">Source</Label>
      <Select value={source} onValueChange={update}>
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
  );
}
