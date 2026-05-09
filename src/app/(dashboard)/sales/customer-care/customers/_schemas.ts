/**
 * Customer drill-down — filter schemas (URL search-params).
 *
 * Inherits the recall page's date range + source, then adds:
 *   - status: all / waiting / in_criteria / made
 *   - user:   optional sales user ID (per-cell click in RecallByUser table)
 *   - page / pageSize: simple offset pagination
 *
 * `from` / `to` are normalized to day boundaries — see ../_schemas.ts.
 */

import { z } from "zod";

import { endOfDay, startOfDay } from "@/lib/dates";

import { RECALL_SOURCES } from "../_schemas";

export const RECALL_STATUSES = ["all", "waiting", "in_criteria", "made"] as const;
export type RecallStatus = (typeof RECALL_STATUSES)[number];

export const STATUS_LABEL: Record<RecallStatus, string> = {
  all: "ทั้งหมด",
  waiting: "รอกด Recall (ตกเกณฑ์)",
  in_criteria: "อยู่ในเกณฑ์",
  made: "กด Recall (ในรอบนี้)",
};

const startOfMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

const today = () => endOfDay(new Date());

export const CustomerListFilterSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    source: z.enum(RECALL_SOURCES).optional(),
    status: z.enum(RECALL_STATUSES).optional(),
    user: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(10).max(200).optional(),
  })
  .transform((v) => ({
    from: v.from ? startOfDay(v.from) : startOfMonth(),
    to: v.to ? endOfDay(v.to) : today(),
    source: v.source ?? "all",
    status: v.status ?? "all",
    user: v.user,
    page: v.page ?? 1,
    pageSize: v.pageSize ?? 50,
  }))
  .refine((v) => v.from <= v.to, { message: "`from` ต้อง <= `to`" });

export type CustomerListFilter = z.infer<typeof CustomerListFilterSchema>;
