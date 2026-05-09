/**
 * Recall trend page — filter schema (URL search-params).
 *
 * Reuses RECALL_SOURCES from the parent page so the source enum stays
 * in one place. `from` / `to` are normalized to day boundaries.
 */

import { z } from "zod";

import { endOfDay, startOfDay } from "@/lib/dates";

import { RECALL_SOURCES, type RecallSource } from "../_schemas";

const ninetyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  d.setHours(0, 0, 0, 0);
  return d;
};

const today = () => endOfDay(new Date());

export const TrendFilterSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    source: z.enum(RECALL_SOURCES).optional(),
  })
  .transform((v) => ({
    from: v.from ? startOfDay(v.from) : ninetyDaysAgo(),
    to: v.to ? endOfDay(v.to) : today(),
    source: v.source ?? "all",
  }))
  .refine((v) => v.from <= v.to, { message: "`from` ต้อง <= `to`" });

export type TrendFilter = z.infer<typeof TrendFilterSchema>;

// Backwards-compatible re-exports — older imports may still reference these.
export { RECALL_SOURCES as TREND_SOURCES };
export type TrendSource = RecallSource;
