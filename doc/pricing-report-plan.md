# CEO Pricing Report — Implementation Plan

แผนการ implement หน้า **Pricing Report** สำหรับ CEO Dashboard
อ่าน MySQL ตรงผ่าน Drizzle (server-first, ไม่พึ่ง Laravel API)

> Status: **shipped 2026-05-10** (rev 1 — pivoted to direct FK after junction
> migration found pending in DB)
> Owner: solo dev
> Estimate: 6–8 ชั่วโมง implementation
> Source module: `tnp-frontend/src/features/Pricing/` + `tnp-backend` Pricing
> Sibling plan: [`sales-report-plan.md`](./sales-report-plan.md)

---

## Context — Pricing Request (PR) คืออะไร

Pricing Request = ใบขอราคาที่ sales/telesales กรอกแทนลูกค้า
ส่งให้ฝ่ายราคาประเมิน → ฝ่ายราคาตอบกลับ → sales เอาราคาไปออก quotation

**Lifecycle (จาก backend controller):**

```
รอส่งคำขอ ──► รอทำราคา ──► ได้ราคาแล้ว ──► (Quotation)
                  │
                  ├─► แก้ไขรอทำราคา (revision)
                  ├─► ทำราคาไม่ได้ (dead-end)
                  └─► ปฏิเสธงาน (rejected)
```

CEO มอง Pricing เป็น **funnel ก่อน Sales** — ถ้าตรงนี้รั่ว/ช้า/ค้าง
จะเห็น sales pipeline หดในอีก 1–2 สัปดาห์

---

## Data sources (MySQL — ฝั่ง tnp-backend)

| Table | ใช้ทำอะไร | สถานะ |
|---|---|---|
| `pricing_requests` | core entity | ✅ มีใน DB + Drizzle |
| `master_status` (where `status_type=1`) | label สถานะ PR | ✅ มีใน DB + Drizzle |
| `master_customers` | ชื่อลูกค้า, source | ✅ |
| `users` | ชื่อ sales, sub-role | ✅ |
| `quotations` (with `pricing_request_id` FK) | **conversion bridge** (direct FK) | ✅ |
| ~~`quotation_pricing_requests`~~ junction | many-to-many (refactor ใหม่) | ⚠️ **migration pending** ใน DB นี้ — ใช้ direct FK บน `quotations.pricing_request_id` แทน |
| `pricing_request_notes` | (out of scope Phase 1) | — |

### ⚠️ Conversion bridge — direct FK on renamed column

DB ตอนนี้อยู่ในสถานะ **partial migration** ของ refactor `2025_08_08_*`:

| Migration | สถานะใน `tnpdb` |
|---|---|
| `000001` create `quotation_pricing_requests` | ❌ pending (junction ไม่มีใน DB) |
| `000002` add columns ใน `quotations` | ✅ applied |
| `000003` data migrate to junction | ❌ pending (skip ไม่มี junction) |
| `000004` drop old `quotations.pricing_request_id` | ✅ applied |
| `131803` add `quotations.primary_pricing_request_ids` (JSON) | ✅ applied |

ผลคือ link ระหว่าง quotation ↔ PR เปลี่ยนจาก:
- เก่า: `quotations.pricing_request_id` (drop ไปแล้ว)
- ใหม่ใน DB ปัจจุบัน: `quotations.primary_pricing_request_id` (1 quote → 1 PR)
- ปลายทาง (ยังไม่ deploy): junction `quotation_pricing_requests` (M:N)

ceo-report จึง query ผ่าน `quotations.primary_pricing_request_id` — เป็นแหล่ง
ข้อมูลจริงในวันนี้

**ผลกระทบต่อ metrics:**
- ✅ "PR converted" = มี row ใน `quotations` ที่ `primary_pricing_request_id =
  pr_id` และ status อยู่ใน `pending_review/approved/sent/completed` (ตาม
  active filter ของ /sales)
- ✅ "Allocated amount" = `SUM(quotations.total_amount)` ของใบที่ link มาที่ PR
  (ทั้งใบ ไม่ใช่ slice เพราะ model 1:1)
- ✅ Trend "converted" line ใช้ `quotations.created_at`
- ⚠️ `quotations.primary_pricing_request_ids` (JSON array) ปัจจุบัน **ไม่ได้
  query** — ถ้ามี quote ที่ตั้งใจแบกหลาย PR ผ่าน column นี้แทน FK ตัวเดียว
  จะหายจาก count (รอ business confirm ว่ามีใช้จริงมั้ย)

**ถ้าวันหลัง migration `2025_08_08_000001 + 000003` ได้รัน:**
- Re-add `export * from "./quotation-pricing-requests"` ใน
  [`src/lib/db/schema/index.ts`](../src/lib/db/schema/index.ts)
- Re-add `quotation_pricing_requests` ใน
  [`drizzle.config.ts`](../drizzle.config.ts) `tablesFilter`
- Pivot queries ใน [`_queries.ts`](../src/app/(dashboard)/pricing/_queries.ts)
  กลับไปใช้ junction (per-PR allocated_amount จะแม่นกว่า + รองรับ M:N)

### Field สำคัญใน `pricing_requests`

| Column | Type | ใช้ใน |
|---|---|---|
| `pr_id` (UUID 36) | PK | drill-down |
| `pr_no` | sequence | display |
| `pr_cus_id` | FK customer | dimension |
| `pr_status_id` | FK master_status | funnel |
| `pr_created_by` | FK user | sales perf |
| `pr_quantity` | int | size of ask |
| `pr_due_date` | date | urgency |
| `pr_created_date` | datetime | trend, aging |
| `pr_updated_date` | datetime | aging proxy |
| `pr_is_deleted` | bool | filter active |

⚠️ **ไม่มี status history table** → time-in-status คำนวณตรงไม่ได้
ใช้ `pr_updated_date - pr_created_date` เป็น proxy หยาบ ๆ

---

## Phase 1 — Schema sync (ต้องทำก่อน)

**Estimate:** ~1 ชม.

ใช้ skill `add-table-to-schema` 4 ครั้ง (อ่าน Laravel migration → map เป็น Drizzle):

1. `pricing_requests` ← `2025_03_27_112631_create_pricing_requests_table.php`
2. `master_status` ← migration ที่สร้าง master_status
3. `quotation_pricing_requests` ← `2025_08_08_000001_create_quotation_pricing_requests_table.php`
4. Re-export ใน `src/lib/db/schema/index.ts`
5. เพิ่มใน `drizzle.config.ts` `tablesFilter`

---

## Phase 2 — Report views (4 view ในหน้าเดียว)

**Route:** `src/app/(dashboard)/pricing/page.tsx`
**Estimate:** ~4–5 ชม.

### View 1 — **Pipeline Funnel** (snapshot ปัจจุบัน)

**ต้องการตอบ:** ตอนนี้ PR ติดอยู่ stage ไหนกี่ใบ?

- COUNT(`pricing_requests`) GROUP BY `pr_status_id`
- WHERE `pr_is_deleted = 0`
- JOIN `master_status` หา label
- KPI ตัวใหญ่ด้านบน: **Conversion to Quotation %** = `quotation_pricing_requests` count distinct PR / total active PR (last 30d)

**Chart:** funnel chart หรือ horizontal bar 6 แถว (1 ต่อ status)
**Filter:** period (default = `month`), source (telesales/sales/online/office)

### View 2 — **Volume Trend** (12 เดือน)

**ต้องการตอบ:** PR ใหม่เข้ามาเทรนด์ขึ้นหรือลง? convert ทันมั้ย?

```
Bar (PR created)   ████ ████ ███  ██   ████ ...
Line (PR → quote)  ──╲    ╱──╲      ╱──
                     ──  ──   ──  ──
```

- BAR: COUNT PR per month (`pr_created_date`)
- LINE: COUNT PR ที่ปรากฏใน `quotation_pricing_requests` per month (group by `quotation_pricing_requests.created_at`)

**Chart:** ComposedChart (Recharts) — Bar + Line ซ้อนแกน Y เดียวกัน

### View 3 — **Aging — PR ค้างใน "รอทำราคา"**

**ต้องการตอบ:** มี PR ค้างฝ่ายราคานานเกินไปกี่ใบ?

- WHERE `pr_status_id IN (รอทำราคา, แก้ไขรอทำราคา)` AND `pr_is_deleted=0`
- GROUP BY age bucket: `<3 วัน` / `3–7` / `7–14` / `>14`
- Click bucket → drill-down list (Phase 2.5 — optional)

**Chart:** stacked bar 1 แท่ง หรือ donut 4 ส่วน
**Highlight:** ตัวเลขใหญ่สีแดง = จำนวน PR ที่ `>14 วัน`

### View 4 — **Top Customers + Sales Performance**

**ต้องการตอบ:** PR เยอะๆ มาจากใคร? sales คนไหน convert เก่ง?

**Sub-view 4a — Top 10 Customers:**
- GROUP BY `pr_cus_id` → JOIN `master_customers`
- COUNT(PR) + SUM(`allocated_amount` จาก junction) + COUNT(quotation distinct)
- ตาราง 10 แถว

**Sub-view 4b — Sales Performance:**
- GROUP BY `pr_created_by` → JOIN `users`
- COUNT(PR สร้าง), COUNT(PR convert เป็น quotation), conversion rate %
- ตาราง

---

## Filter bar (shared 4 view)

| Filter | Default | Options |
|---|---|---|
| Period | `month` | today / week / month / quarter / year / custom |
| Source | `all` | sales / telesales / online / office / all |
| Sales user | `all` | dropdown (จาก `users`) |

Filter เก็บใน URL search params (server component re-render) — ตามแนว `server-first.md`

---

## Decisions ที่ต้องยืนยันก่อน implement

1. **มูลค่า** — ใช้ `quotation_pricing_requests.allocated_amount` เป็น "มูลค่าที่ PR สร้างได้" หรือใช้ subtotal ของ quotation ทั้งใบ?
   - **เสนอ:** ใช้ `allocated_amount` (ตรงประเด็นกว่า — 1 quote อาจมาจากหลาย PR)
2. **Default period** — `month` หรือ `quarter`?
   - **เสนอ:** `month` (สอดคล้องกับ sales-report-plan)
3. **Aging buckets** — `<3 / 3–7 / 7–14 / >14` พอมั้ย หรือ `<1 / 1–3 / 3–7 / >7`?
   - **เสนอ:** ขอ benchmark จากฝ่ายราคาว่าปกติประเมินราคากี่วัน
4. **Drill-down level** — Phase 1 ทำแค่ aggregate / Phase 2 เพิ่มลิสต์ PR รายตัวคลิก row ได้?
   - **เสนอ:** Phase 1 = aggregate-only (CEO ไม่อ่าน list)
5. **PDF export** — ต้องมีมั้ย? (sales-report ยังไม่มี)
   - **เสนอ:** ยังไม่ต้อง — รอ CEO บอกว่าอยาก print

---

## Open questions (ฝั่ง business)

- "ใบราคา" ที่ CEO สนใจคือ **ใบใหม่** หรือ **ใบที่กำลังค้าง**?
- Conversion rate ที่ "ดี" ของบริษัทคือกี่ %?
- มี SLA ของฝ่ายราคามั้ย (ต้องตอบราคาภายใน X วัน)?

---

## Out of scope (ตัดออกจาก Phase 1)

- ❌ List view รายตัว PR — มีในหน้า `tnp-frontend` อยู่แล้ว
- ❌ Edit/approve PR — operational task ไม่ใช่ executive
- ❌ `pricing_request_notes` (sales/price/manager comments) — ลึกเกินระดับ CEO
- ❌ Realtime polling — read-only snapshot พอ (period filter = re-render)
- ❌ Comparison vs prev period (เช่น "เดือนนี้ vs เดือนที่แล้ว") — Phase 2

---

## Files ที่จะสร้าง/แตะ

```
tnp-ceo-report/
├── src/lib/db/schema/
│   ├── pricing-requests.ts           ← NEW
│   ├── master-status.ts              ← NEW
│   ├── quotation-pricing-requests.ts ← NEW
│   └── index.ts                      ← edit (re-export)
├── src/app/(dashboard)/pricing/
│   ├── page.tsx                      ← NEW (server component)
│   ├── _queries.ts                   ← NEW (Drizzle SELECT 4 ตัว)
│   ├── _schemas.ts                   ← NEW (Zod filter schema)
│   └── _components/
│       ├── PipelineFunnel.tsx        ← NEW (client island, Recharts)
│       ├── VolumeTrend.tsx           ← NEW (ComposedChart)
│       ├── AgingBuckets.tsx          ← NEW
│       ├── TopCustomersTable.tsx     ← NEW (server)
│       └── SalesPerformanceTable.tsx ← NEW (server)
├── drizzle.config.ts                 ← edit (tablesFilter)
└── (sidebar registration ตาม convention)
```

---

## Skills ที่จะใช้

| Step | Skill |
|---|---|
| Phase 1 — เพิ่ม table | `add-table-to-schema` (×3) |
| Phase 2 — scaffold หน้า | `add-report` |
| Phase 2 — chart | `build-recharts-chart` (×3 — funnel, trend, aging) |

---

## Risk / สิ่งที่อาจทำให้ช้า

1. **Drizzle pull ค้าง** — schema ต้อง hand-map (เป็นสภาพปัจจุบันของ ceo-report)
2. **`master_status` UUID hardcoded** — ID ของแต่ละ status ฝัง code Laravel (`20db8b15-...` = "รอทำราคา") ต้อง mirror เป็น const ฝั่ง ceo-report ระวังหลุด sync
3. **PR ที่มี quotation หลายใบ** — junction table อาจทำให้ COUNT distinct ผิดถ้าไม่ระวัง

---

> **Next:** รอ user ปรับ plan → ค่อย proceed Phase 1
