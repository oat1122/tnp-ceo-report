/**
 * Sales report — filter schemas (URL search-params).
 *
 * Default range: ย้อน 90 วันจากวันปัจจุบัน (Bangkok). Coerce ผ่าน Zod ให้
 * page handler ได้ Date จริง ไม่ใช่ string ดิบจาก searchParams.
 */

import { z } from "zod";

const ninetyDaysAgo = () => {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  d.setHours(0, 0, 0, 0);
  return d;
};

const today = () => {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
};

export const SalesFilterSchema = z
  .object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .transform((v) => ({
    from: v.from ?? ninetyDaysAgo(),
    to: v.to ?? today(),
  }))
  .refine((v) => v.from <= v.to, {
    message: "`from` ต้อง <= `to`",
  });

export type SalesFilter = z.infer<typeof SalesFilterSchema>;
