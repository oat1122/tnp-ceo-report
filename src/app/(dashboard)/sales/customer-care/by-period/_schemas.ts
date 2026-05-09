/**
 * By-period view — filter schema. Just a source dropdown; the periods
 * (today / yesterday / last month) are computed server-side from
 * Bangkok time, not user-supplied.
 */

import { z } from "zod";

import { RECALL_SOURCES, type RecallSource } from "../_schemas";

export const ByPeriodFilterSchema = z
  .object({
    source: z.enum(RECALL_SOURCES).optional(),
  })
  .transform((v) => ({ source: v.source ?? "all" }));

export type ByPeriodFilter = z.infer<typeof ByPeriodFilterSchema>;
export type { RecallSource };
