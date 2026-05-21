"use client";

import { CalendarRange } from "lucide-react";
import { useState } from "react";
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
import { cn } from "@/lib/utils";

import { endOfDay, startOfDay } from "@/lib/dates";

const dayMediumFmt = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium" });
const dayShortFmt = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
});

/**
 * Range picker dialog — Calendar in `mode="range"` with 2 months side
 * by side. Replaces a pair of `<Input type="date">` fields with the
 * polished shadcn pattern. Self-contained: no preset tabs, no source
 * dropdown. For the full-featured filter use `DateFilter` instead.
 */
export function DateRangeDialog({
  value,
  onChange,
  className,
  triggerSize = "default",
}: {
  value: { from: Date; to: Date };
  onChange: (next: { from: Date; to: Date }) => void;
  className?: string;
  triggerSize?: "default" | "sm";
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>({
    from: value.from,
    to: value.to,
  });

  const display = `${dayShortFmt.format(value.from)} – ${dayMediumFmt.format(value.to)}`;

  const handleOpenChange = (next: boolean) => {
    if (next) setDraft({ from: value.from, to: value.to });
    setOpen(next);
  };

  const apply = () => {
    if (!draft?.from) return;
    // Allow a single-day pick: if user only picked `from`, treat that
    // day as both ends of the range.
    const fromDay = startOfDay(draft.from);
    const toDay = endOfDay(draft.to ?? draft.from);
    onChange({ from: fromDay, to: toDay });
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={triggerSize === "sm" ? "sm" : "default"}
          className={cn("justify-start font-normal", className)}
        >
          <CalendarRange className="size-4" />
          <span>{display}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-fit">
        <DialogHeader>
          <DialogTitle>ระบุช่วงวันที่</DialogTitle>
        </DialogHeader>
        <Calendar
          mode="range"
          numberOfMonths={2}
          selected={draft}
          onSelect={setDraft}
          defaultMonth={value.from}
        />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
          >
            ยกเลิก
          </Button>
          <Button type="button" onClick={apply} disabled={!draft?.from}>
            ตกลง
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
