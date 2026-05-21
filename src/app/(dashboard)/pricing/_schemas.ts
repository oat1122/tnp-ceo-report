/**
 * Pricing report — filter schema (URL search-params).
 *
 * Default range: ย้อน 90 วัน (สอดคล้องกับ /sales). Pricing pipeline ส่วนมาก
 * จบใน ~30–45 วัน ดังนั้น 90 วันครอบคลุม cohort ที่เปิดราคา + ยังไม่ปิด
 * เพียงพอสำหรับ trend + funnel snapshot.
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

export const PricingFilterSchema = z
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

export type PricingFilter = z.infer<typeof PricingFilterSchema>;
