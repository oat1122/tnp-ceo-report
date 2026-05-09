/**
 * Recall report — filter schemas (URL search-params).
 *
 * - `from` / `to` กำหนดช่วงสำหรับ `recalls_made_count`
 *   (waiting/in_criteria เทียบกับ NOW() — ไม่ผูกกับช่วง)
 * - `source` ตรงกับ master_customers.cus_source — ถ้าไม่ใส่ = ทั้งหมด
 *
 * `from` / `to` are normalized to start-of-day / end-of-day so that a
 * date-picker value like "2026-05-09" expands to a full-day range.
 * Without this, `z.coerce.date()` parses ISO date strings as UTC
 * midnight (07:00 Bangkok), and the filter would miss most of the day.
 */

import { z } from "zod";

import { endOfDay, startOfDay } from "@/lib/dates";

const startOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

const today = () => endOfDay(new Date());

export const RECALL_SOURCES = [
  "all",
  "sales",
  "telesales",
  "online",
  "office",
] as const;

export type RecallSource = (typeof RECALL_SOURCES)[number];

export const RecallFilterSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    source: z.enum(RECALL_SOURCES).optional(),
  })
  .transform((v) => ({
    from: v.from ? startOfDay(v.from) : startOfMonth(),
    to: v.to ? endOfDay(v.to) : today(),
    source: v.source ?? "all",
  }))
  .refine((v) => v.from <= v.to, { message: "`from` ต้อง <= `to`" });

export type RecallFilter = z.infer<typeof RecallFilterSchema>;
