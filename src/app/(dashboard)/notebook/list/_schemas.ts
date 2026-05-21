/**
 * Notebook drill-down — filter schema (URL search-params).
 *
 * Inherits date+workflow from parent /notebook page, then adds:
 *   - type: which KPI we're drilling into
 *      'activities' → notebook_histories events (created/updated)
 *      'claimed'    → notebooks where nb_claimed_at falls in window
 *      'converted'  → notebooks where nb_converted_at falls in window
 *   - user: optional filter for actor (activities) or manage_by (claimed/converted)
 *   - page / pageSize: simple offset pagination
 */

import { z } from "zod";

import { endOfDay, startOfDay } from "@/lib/dates";

import { NOTEBOOK_WORKFLOWS } from "../_schemas";

export const NOTEBOOK_LIST_TYPES = ["activities", "claimed", "converted"] as const;
export type NotebookListType = (typeof NOTEBOOK_LIST_TYPES)[number];

export const TYPE_LABEL: Record<NotebookListType, string> = {
  activities: "Activities (created + updated)",
  claimed: "Leads claimed",
  converted: "Leads converted",
};

const thirtyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  d.setHours(0, 0, 0, 0);
  return d;
};

const today = () => endOfDay(new Date());

export const NotebookListFilterSchema = z
  .object({
    type: z.enum(NOTEBOOK_LIST_TYPES).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    workflow: z.enum(NOTEBOOK_WORKFLOWS).optional(),
    user: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(10).max(200).optional(),
  })
  .transform((v) => ({
    type: v.type ?? "activities",
    from: v.from ? startOfDay(v.from) : thirtyDaysAgo(),
    to: v.to ? endOfDay(v.to) : today(),
    workflow: v.workflow ?? "all",
    user: v.user,
    page: v.page ?? 1,
    pageSize: v.pageSize ?? 50,
  }))
  .refine((v) => v.from <= v.to, { message: "`from` ต้อง <= `to`" });

export type NotebookListFilter = z.infer<typeof NotebookListFilterSchema>;
