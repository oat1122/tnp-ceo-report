"use client";

import {
  Calendar as CalendarIcon,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type DatePreset =
  | "today"
  | "week"
  | "month"
  | "quarter"
  | "year"
  | "custom";

export type DateFilterValue = {
  preset: DatePreset;
  /** Periods relative to current — 0 = current, -1 = previous, +1 = next. Ignored when preset === "custom". */
  offset: number;
  from: Date;
  to: Date;
  source: string;
};

export type DateFilterSource = { value: string; label: string };

type DateFilterProps = {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  sources?: DateFilterSource[];
  sourceLabel?: string;
  className?: string;
};

const PRESETS: ReadonlyArray<{
  key: Exclude<DatePreset, "custom">;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}> = [
  { key: "today", label: "วันนี้", Icon: CalendarCheck },
  { key: "week", label: "สัปดาห์นี้", Icon: CalendarRange },
  { key: "month", label: "เดือนนี้", Icon: CalendarDays },
  { key: "quarter", label: "ไตรมาสนี้", Icon: CalendarClock },
  { key: "year", label: "ปีนี้", Icon: CalendarIcon },
];

function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

function endOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(23, 59, 59, 999);
  return r;
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

// Monday-start ISO week
function startOfIsoWeek(d: Date): Date {
  const r = startOfDay(d);
  const dow = (r.getDay() + 6) % 7;
  r.setDate(r.getDate() - dow);
  return r;
}

const monthYearFmt = new Intl.DateTimeFormat("th-TH", {
  month: "long",
  year: "numeric",
});
const dayMediumFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" });
const dayShortFmt = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
});

export function computeRange(
  preset: Exclude<DatePreset, "custom">,
  offset: number,
): { from: Date; to: Date; label: string } {
  const now = new Date();
  switch (preset) {
    case "today": {
      const d = addDays(now, offset);
      return { from: startOfDay(d), to: endOfDay(d), label: dayMediumFmt.format(d) };
    }
    case "week": {
      const start = addDays(startOfIsoWeek(now), offset * 7);
      const end = addDays(start, 6);
      return {
        from: startOfDay(start),
        to: endOfDay(end),
        label: `${dayShortFmt.format(start)} – ${dayMediumFmt.format(end)}`,
      };
    }
    case "month": {
      const m = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const from = startOfDay(m);
      const to = endOfDay(new Date(m.getFullYear(), m.getMonth() + 1, 0));
      return { from, to, label: monthYearFmt.format(m) };
    }
    case "quarter": {
      const currentQ = Math.floor(now.getMonth() / 3);
      const target = currentQ + offset;
      const yr = now.getFullYear() + Math.floor(target / 4);
      const q = ((target % 4) + 4) % 4;
      const from = startOfDay(new Date(yr, q * 3, 1));
      const to = endOfDay(new Date(yr, q * 3 + 3, 0));
      return { from, to, label: `Q${q + 1} ${yr + 543}` };
    }
    case "year": {
      const y = now.getFullYear() + offset;
      const from = startOfDay(new Date(y, 0, 1));
      const to = endOfDay(new Date(y, 11, 31));
      return { from, to, label: String(y + 543) };
    }
  }
}

export function defaultDateFilterValue(initialSource = "all"): DateFilterValue {
  const r = computeRange("month", 0);
  return {
    preset: "month",
    offset: 0,
    from: r.from,
    to: r.to,
    source: initialSource,
  };
}

export function DateFilter({
  value,
  onChange,
  sources,
  sourceLabel = "แหล่งที่มา",
  className,
}: DateFilterProps) {
  const [customOpen, setCustomOpen] = useState(false);
  const [draftRange, setDraftRange] = useState<DateRange | undefined>({
    from: value.from,
    to: value.to,
  });

  const isCustom = value.preset === "custom";

  const periodLabel =
    value.preset === "custom"
      ? `${dayMediumFmt.format(value.from)} – ${dayMediumFmt.format(value.to)}`
      : computeRange(value.preset, value.offset).label;

  const selectPreset = (preset: Exclude<DatePreset, "custom">) => {
    const r = computeRange(preset, 0);
    onChange({ ...value, preset, offset: 0, from: r.from, to: r.to });
  };

  const navigate = (delta: number) => {
    if (value.preset === "custom") return;
    const offset = value.offset + delta;
    const r = computeRange(value.preset, offset);
    onChange({ ...value, offset, from: r.from, to: r.to });
  };

  const openCustom = () => {
    setDraftRange({ from: value.from, to: value.to });
    setCustomOpen(true);
  };

  const applyCustom = () => {
    if (!draftRange?.from || !draftRange.to) return;
    onChange({
      ...value,
      preset: "custom",
      offset: 0,
      from: startOfDay(draftRange.from),
      to: endOfDay(draftRange.to),
    });
    setCustomOpen(false);
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card text-card-foreground shadow-sm",
        className,
      )}
    >
      <div
        role="tablist"
        className="flex flex-wrap gap-1 border-b border-border px-2 py-1.5"
      >
        {PRESETS.map(({ key, label, Icon }) => {
          const active = value.preset === key;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => selectPreset(key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-end gap-3 px-3 py-2.5">
        {sources?.length ? (
          <div className="flex flex-col gap-1">
            <Label className="text-xs text-muted-foreground">
              {sourceLabel}
            </Label>
            <Select
              value={value.source}
              onValueChange={(v) => onChange({ ...value, source: v })}
            >
              <SelectTrigger size="sm" className="min-w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sources.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div className="ml-auto flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={isCustom}
            onClick={() => navigate(-1)}
            aria-label="ช่วงก่อนหน้า"
          >
            <ChevronLeft />
          </Button>
          <span className="min-w-36 text-center text-sm">{periodLabel}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={isCustom}
            onClick={() => navigate(1)}
            aria-label="ช่วงถัดไป"
          >
            <ChevronRight />
          </Button>
        </div>

        <Dialog open={customOpen} onOpenChange={setCustomOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              variant={isCustom ? "default" : "outline"}
              size="sm"
              onClick={openCustom}
            >
              <CalendarRange className="size-4" />
              ระบุวันที่
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-fit">
            <DialogHeader>
              <DialogTitle>ระบุช่วงวันที่</DialogTitle>
            </DialogHeader>
            <Calendar
              mode="range"
              numberOfMonths={2}
              selected={draftRange}
              onSelect={setDraftRange}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setCustomOpen(false)}>
                ยกเลิก
              </Button>
              <Button
                onClick={applyCustom}
                disabled={!draftRange?.from || !draftRange.to}
              >
                ตกลง
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
