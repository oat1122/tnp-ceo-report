"use client";

import { Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateRangeDialog } from "@/components/shared/date-range-dialog";

import { RECALL_SOURCES, type RecallSource } from "../../customer-care/_schemas";
import { MAX_SLOTS } from "../_schemas";
import type { SalesUserOption } from "../_queries";

const SOURCE_LABEL: Record<RecallSource, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

type EditorSlot = {
  userId: number | null;
  from: Date;
  to: Date;
};

function toInputDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function emptySlot(): EditorSlot {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  return { userId: null, from: monthStart, to: today };
}

export function SlotEditor({
  initialSlots,
  initialSource,
  salesUsers,
}: {
  initialSlots: Array<{ userId: number; from: Date; to: Date }>;
  initialSource: RecallSource;
  salesUsers: SalesUserOption[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [slots, setSlots] = useState<EditorSlot[]>(() => {
    if (initialSlots.length > 0) return [...initialSlots];
    return [emptySlot()];
  });
  const [source, setSource] = useState<RecallSource>(initialSource);

  const updateSlot = (i: number, patch: Partial<EditorSlot>) => {
    setSlots((prev) => {
      const next = [...prev];
      next[i] = { ...next[i]!, ...patch };
      return next;
    });
  };

  const addSlot = () => {
    setSlots((prev) =>
      prev.length >= MAX_SLOTS ? prev : [...prev, emptySlot()],
    );
  };

  const removeSlot = (i: number) => {
    setSlots((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, j) => j !== i),
    );
  };

  const apply = () => {
    const validSlots = slots.filter(
      (s): s is EditorSlot & { userId: number } => s.userId !== null,
    );

    const sp = new URLSearchParams(params);
    if (validSlots.length === 0) {
      sp.delete("users");
      sp.delete("froms");
      sp.delete("tos");
    } else {
      sp.set("users", validSlots.map((s) => s.userId).join(","));
      sp.set("froms", validSlots.map((s) => toInputDate(s.from)).join(","));
      sp.set("tos", validSlots.map((s) => toInputDate(s.to)).join(","));
    }
    if (source === "all") sp.delete("source");
    else sp.set("source", source);
    router.push(`?${sp.toString()}`);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-muted-foreground">Source</Label>
          <Select
            value={source}
            onValueChange={(v) => setSource(v as RecallSource)}
          >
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

      <div className="flex flex-col gap-2">
        {slots.map((slot, i) => (
          <div
            key={i}
            className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card/50 p-3"
          >
            <div className="self-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
              #{i + 1}
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">Sales</Label>
              <Select
                value={slot.userId !== null ? String(slot.userId) : ""}
                onValueChange={(v) => updateSlot(i, { userId: Number(v) })}
              >
                <SelectTrigger className="w-56">
                  <SelectValue placeholder="เลือก sales..." />
                </SelectTrigger>
                <SelectContent>
                  {salesUsers.map((u) => (
                    <SelectItem key={u.userId} value={String(u.userId)}>
                      {u.fullName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label className="text-xs text-muted-foreground">ช่วงวันที่</Label>
              <DateRangeDialog
                value={{ from: slot.from, to: slot.to }}
                onChange={(r) => updateSlot(i, { from: r.from, to: r.to })}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove slot ${i + 1}`}
              disabled={slots.length <= 1}
              onClick={() => removeSlot(i)}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={addSlot}
          disabled={slots.length >= MAX_SLOTS}
        >
          + เพิ่ม slot
        </Button>
        <Button type="button" onClick={apply}>
          Apply
        </Button>
      </div>
    </div>
  );
}
