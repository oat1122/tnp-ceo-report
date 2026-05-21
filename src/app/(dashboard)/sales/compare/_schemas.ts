/**
 * Compare-chart filter schema (URL search-params).
 *
 * Slots are encoded as 3 parallel comma-separated arrays so the URL
 * stays human-readable and shareable:
 *
 *   ?users=42,15,42&froms=2026-05-01,2026-04-01,2026-03-01&tos=2026-05-31,2026-04-30,2026-03-31&source=all
 *
 * Any slot whose `userId` is missing, whose dates fail to parse, or
 * whose from > to is silently dropped (defensive — bad URL shouldn't
 * 500 the page).
 */

import { z } from "zod";

import { endOfDay, startOfDay } from "@/lib/dates";

import { RECALL_SOURCES } from "../customer-care/_schemas";

export type CompareSlot = {
  userId: number;
  from: Date;
  to: Date;
};

const csvList = (v: string | undefined) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export const MAX_SLOTS = 6;

export const CompareFilterSchema = z
  .object({
    users: z.string().optional(),
    froms: z.string().optional(),
    tos: z.string().optional(),
    source: z.enum(RECALL_SOURCES).optional(),
  })
  .transform((v) => {
    const userIds = csvList(v.users).map(Number);
    const fromStrs = csvList(v.froms);
    const toStrs = csvList(v.tos);

    const len = Math.min(userIds.length, fromStrs.length, toStrs.length, MAX_SLOTS);
    const slots: CompareSlot[] = [];
    for (let i = 0; i < len; i++) {
      const userId = userIds[i];
      const fromRaw = new Date(fromStrs[i]!);
      const toRaw = new Date(toStrs[i]!);
      if (!Number.isInteger(userId) || userId <= 0) continue;
      if (Number.isNaN(fromRaw.getTime()) || Number.isNaN(toRaw.getTime())) continue;
      const from = startOfDay(fromRaw);
      const to = endOfDay(toRaw);
      if (from > to) continue;
      slots.push({ userId, from, to });
    }

    return {
      slots,
      source: v.source ?? "all",
    };
  });

export type CompareFilter = z.infer<typeof CompareFilterSchema>;
