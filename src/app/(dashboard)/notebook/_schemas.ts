/**
 * Notebook report — filter schemas (URL search-params).
 *
 * - `from` / `to` filter notebook_histories.created_at (activity window).
 * - `workflow` narrows to 'standard' (regular activity) vs 'lead_queue'
 *   (intake leads). Default = all (count both).
 *
 * `from` / `to` are normalized to day boundaries — see lib/dates.ts.
 */

import { z } from "zod";

import { endOfDay, startOfDay } from "@/lib/dates";

export const NOTEBOOK_WORKFLOWS = ["all", "standard", "lead_queue"] as const;
export type NotebookWorkflow = (typeof NOTEBOOK_WORKFLOWS)[number];

const thirtyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  d.setHours(0, 0, 0, 0);
  return d;
};

const today = () => endOfDay(new Date());

export const NotebookFilterSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    workflow: z.enum(NOTEBOOK_WORKFLOWS).optional(),
  })
  .transform((v) => ({
    from: v.from ? startOfDay(v.from) : thirtyDaysAgo(),
    to: v.to ? endOfDay(v.to) : today(),
    workflow: v.workflow ?? "all",
  }))
  .refine((v) => v.from <= v.to, { message: "`from` ต้อง <= `to`" });

export type NotebookFilter = z.infer<typeof NotebookFilterSchema>;
