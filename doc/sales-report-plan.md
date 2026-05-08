# CEO Sales Report — Implementation Plan

แผนการ implement หน้า **Sales Report** สำหรับ CEO Dashboard ผ่านระบบ
Customer ที่มีอยู่ใน tnp-backend

> Status: **draft, decisions confirmed 2026-05-08**
> Owner: solo dev
> Estimate: 4–6 ชั่วโมง implementation
> Related rules: [`../.claude/rules/module-structure.md`](../.claude/rules/module-structure.md),
> [`../.claude/rules/server-first.md`](../.claude/rules/server-first.md),
> [`../.claude/rules/laravel-api-client.md`](../.claude/rules/laravel-api-client.md)

## Context — สิ่งที่มีอยู่แล้ว

### Backend (tnp-backend) — พร้อม 95%

`app/Http/Controllers/Api/V1/Customers/KpiController.php` +
`app/Services/KpiService.php` มี endpoints ครบสำหรับ aggregation:

| Endpoint | คืนค่า | สถานะ |
|---|---|---|
| `GET /api/v1/customers/kpi` | summary, by_source, by_business_type, by_allocation, by_user, recallStats, recallByUser, comparison | ✅ ใช้ได้ |
| `GET /api/v1/customers/kpi/details` | drill-down paginated list | ✅ ใช้ได้ |
| `GET /api/v1/customers/kpi/recall-details` | recall drill-down | ✅ ใช้ได้ (ไม่ใช้ใน Phase 1) |
| `GET /api/v1/customers/kpi/recall-history` | snapshot ย้อนหลัง | ✅ ใช้ได้ (ไม่ใช้ใน Phase 1) |
| `GET /api/v1/customers/kpi/export` | CSV | ✅ ใช้ได้ (Phase 2) |
| `GET /api/v1/customers/kpi/trend` | **12-month trend** | ❌ ต้องสร้างใหม่ |

**Filters ที่ controller รับอยู่แล้ว:** `period`
(today/week/month/quarter/year/custom + `prev_*`), `start_date`,
`end_date`, `source_filter` (telesales/sales/online/office/all),
`user_id`

**Auth:** ผ่าน `auth:sanctum` middleware + role check
(`admin/manager/telesale/sale`) ใน `KpiController::canAccessKpi()` —
CEO อยู่ role `admin` หรือ `manager` ผ่านได้

### Customer data shape — ที่จะเป็น dimension หลัก

จาก `app/Models/MasterCustomer.php`:

| Field | Type | ใช้ใน |
|---|---|---|
| `cus_source` | enum: `sales`, `telesales`, `online`, `office` | Channel breakdown |
| `cus_allocation_status` | enum: `pool`, `allocated` | Pool vs allocated card |
| `cus_manage_by` | int (user_id) | Top sales ranking + drill-down |
| `cus_created_date` | datetime | Trend / period filter |
| `cus_bt_id` | string (business type) | (ไม่ใช้ใน Phase 1) |

Scopes มีอยู่แล้ว: `active()`, `inPool()`, `fromTelesales()`,
`filterByDateRange()`, `filterBySalesNames()`, `filterByChannels()`

### Legacy Telesales dashboard (อ้างอิงเปรียบเทียบ)

`tnp-frontend/src/pages/Telesales/` เป็น operational dashboard สำหรับ
manager/sales — มี recall management, notebook tracking, polling 60s,
drill-down dialogs ทุกตัว → **ไม่ใช่ shape ที่ CEO ต้องการ** ตาม
`server-first.md` (read-heavy, low-interactivity, executive-altitude)

CEO version จะใช้ subset ของ KPI endpoints + UI ที่เบากว่า

---

## Decisions (ยืนยันแล้ว)

1. **Trend chart 12 เดือน:** เพิ่ม BE endpoint ใหม่ `GET /customers/kpi/trend` —
   ไม่ใช้ client-side loop (สิ้นเปลือง + โหลด BE หนัก)
2. **Drill-down:** มี — click row sales → ไปหน้า detail
   `/sales/[userId]/page.tsx` (ใช้ Next.js dynamic segment)
3. **Default period filter:** `month` (เดือนปัจจุบัน)

---

## Phase 1A — Backend trend endpoint

**Estimate:** ~30 นาที | **Touch:** tnp-backend (3 ไฟล์)

### 1. Service method ใหม่

`app/Services/KpiService.php`:

```php
public function getMonthlyTrend(
    int $months,
    string $sourceFilter,
    $user
): array {
    // วน loop ย้อนหลัง N เดือน (default 12)
    // ต่อรอบเรียก MasterCustomer::filterByDateRange(start, end)
    //   ของเดือนนั้น + filterByChannels ตาม sourceFilter
    // group COUNT() แยกตาม cus_source
    // คืน array<{ month: "YYYY-MM", total: int, by_source: array<source, int> }>
}
```

หมายเหตุ — ใช้ scope ที่มีอยู่แล้วใน `MasterCustomer` ไม่ต้องเขียน raw
SQL ตาม [`eloquent.md`](../../../TNP-FormHelpers/tnp-backend/.claude/rules/eloquent.md)

### 2. Controller action ใหม่

`app/Http/Controllers/Api/V1/Customers/KpiController.php` — เพิ่ม:

```php
public function trend(Request $request): JsonResponse
{
    $user = auth()->user();
    if (! $this->canAccessKpi($user)) {
        return response()->json([
            'success' => false,
            'message' => 'Unauthorized',
        ], 403);
    }

    $request->validate([
        'months' => 'nullable|integer|min:1|max:24',
        'source_filter' => 'nullable|in:telesales,sales,online,office,all',
    ]);

    $months = $request->input('months', 12);
    $sourceFilter = $request->input('source_filter', 'all');

    $data = $this->kpiService->getMonthlyTrend($months, $sourceFilter, $user);

    return response()->json([
        'success' => true,
        'data' => $data,
    ]);
}
```

⚠️ Response shape ใช้ `success: true` ตาม shared rule
[`api-contract.md`](../../../TNP-FormHelpers/.claude/rules/api-contract.md)
(ไม่ใช่ `status: success` แบบ AuthController เก่า)

### 3. Route registration

`routes/api.php` ใน group `auth:sanctum` ที่มี kpi อื่นๆ อยู่ (~ line 88):

```php
Route::controller(\App\Http\Controllers\Api\V1\Customers\KpiController::class)->group(function () {
    Route::get('/customers/kpi', 'dashboard');
    Route::get('/customers/kpi/details', 'details');
    Route::get('/customers/kpi/export', 'export');
    Route::get('/customers/kpi/trend', 'trend'); // ← ใหม่
});
```

### Verify ก่อนไป Phase 1B

```bash
curl -i "http://localhost:8000/api/v1/customers/kpi/trend?months=12" \
  -H "Authorization: Bearer <token>"
# ต้องได้ 200 + JSON { success: true, data: [...12 entries...] }
```

---

## Phase 1B — Frontend dashboard

**Estimate:** ~2–3 ชั่วโมง | **Touch:** tnp-ceo-report

### Dependencies ที่ต้องติดตั้งก่อน

ตาม [`setup.md`](../setup.md) Step 1 ที่ยังไม่ได้รัน:

```bash
npx shadcn@latest init                  # ครั้งเดียว — เลือก New York / Slate / CSS vars: Yes
npx shadcn@latest add card table chart skeleton button
npm install date-fns
```

หมายเหตุ — Recharts มากับ `shadcn chart` ไม่ต้องติด `recharts` แยก

### โครงสร้างไฟล์

ตาม [`module-structure.md`](../.claude/rules/module-structure.md):

```
src/app/(dashboard)/sales/
├── page.tsx                      # Server — root page
├── _queries.ts                   # fetchKpiDashboard + fetchKpiTrend
├── _schemas.ts                   # Zod: KpiDashboard, TrendPoint, SalesRow
└── _components/
    ├── period-filter.tsx         # Client — push ?period=... → URL
    ├── source-filter.tsx         # Client — push ?source=... → URL
    ├── summary-row.tsx           # Server — 3 cards (total / pool / allocated + Δ%)
    ├── channel-donut.tsx         # Client — Recharts donut from by_source
    ├── monthly-trend-chart.tsx   # Client — Recharts line 12 months
    └── top-sales-table.tsx       # Server — row = <Link href="/sales/{userId}">
```

### Page contract

`page.tsx` รับ searchParams (Next.js 15+ async — ดู
[`nextjs-16-conventions.md`](../.claude/rules/nextjs-16-conventions.md)):

```tsx
export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; source?: string }>;
}) {
  const { period = "month", source = "all" } = await searchParams;
  const token = (await cookies()).get(env.AUTH_COOKIE)?.value;

  const [dashboard, trend] = await Promise.all([
    fetchKpiDashboard({ period, source, token }),
    fetchKpiTrend({ months: 12, source, token }),
  ]);
  // render summary-row, channel-donut, monthly-trend-chart, top-sales-table
}
```

URL state pattern (ตาม Pattern 3 ใน `server-first.md`) — filter เปลี่ยน
URL → server re-render → ไม่ต้อง `useState`:

| URL | ผล |
|---|---|
| `/sales` | default = month + all sources |
| `/sales?period=year` | ทั้งปี + all sources |
| `/sales?period=month&source=telesales` | เดือนนี้ + telesales เท่านั้น |

### Component responsibilities

| Component | Server/Client | หน้าที่ |
|---|---|---|
| `summary-row` | Server | 3 cards: Total / In Pool / Allocated + เลข Δ% เทียบ prev period (มาจาก `dashboard.comparison`) |
| `channel-donut` | Client | Donut chart แยกตาม `cus_source` (มาจาก `dashboard.by_source`) |
| `monthly-trend-chart` | Client | Line chart 12 จุด (มาจาก `trend` endpoint ใหม่) |
| `top-sales-table` | Server | Table top 10 sales — แต่ละ row เป็น `<Link href={\`/sales/${userId}\`}>` |
| `period-filter` | Client | Buttons: month / quarter / year — push เข้า URL |
| `source-filter` | Client | Dropdown: all / sales / telesales / online / office — push เข้า URL |

---

## Phase 1C — Sales person detail page

**Estimate:** ~1–2 ชั่วโมง | **Touch:** tnp-ceo-report

### โครงสร้างไฟล์

```
src/app/(dashboard)/sales/[userId]/
├── page.tsx                      # Server
├── _queries.ts                   # fetchSalesPersonDetails(userId, period)
└── _components/
    ├── sales-person-header.tsx   # Server — ชื่อ + ตำแหน่ง + period selector
    ├── personal-monthly-bar.tsx  # Client — bar chart รายเดือนเฉพาะ user นี้
    └── customer-list-table.tsx   # Server — table ลูกค้าที่ user คนนี้ดูแล
```

### Data sources (re-use BE เดิม)

- `GET /customers/kpi?period=X&user_id=<userId>` — KPI ของ user คนนั้น
- `GET /customers/kpi/details?period=X&user_id=<userId>&kpi_type=created_by`
  — list ลูกค้าที่ user สร้าง
- `GET /customers/kpi/trend?months=12&user_id=<userId>` — ต้องเพิ่ม
  param `user_id` ใน trend endpoint ของ Phase 1A ด้วย

> ⚠️ Phase 1A ต้องรองรับ `user_id` filter ตั้งแต่ต้น เพื่อไม่ต้องแก้
> endpoint รอบสอง

---

## Out of scope (Phase 1 ไม่ทำ)

ตัดออกเทียบกับ legacy Telesales — เพราะเป็น operational metric ไม่ใช่
executive-altitude:

- ❌ Recall stats (waiting / in_criteria / made)
- ❌ Recall by sales table
- ❌ Notebook report section
- ❌ Drill-down ระดับ customer-level (จาก customer list ในหน้า detail)
- ❌ CSV export
- ❌ Polling 60s — ใช้ `revalidate: 300` (5 นาที) พอสำหรับ CEO
- ❌ Custom date range picker — มีแค่ preset month/quarter/year
- ❌ Forecast / target comparison

ของเหล่านี้ list ไว้ใน [`../roadmap.md`](../roadmap.md) ถ้า Phase 2+
ต้องการเพิ่ม

---

## Implementation order (ที่แนะนำ)

| Step | What | Why this order |
|---|---|---|
| 1 | Phase 1A — BE trend endpoint | ทดสอบด้วย curl ได้ก่อน FE จะ consume |
| 2 | shadcn init + install deps | ต้องมีก่อนเขียน component |
| 3 | `_schemas.ts` + `_queries.ts` | Type-safe contract กับ BE ก่อนทำ UI |
| 4 | `page.tsx` + `summary-row` (server only) | ทดสอบ flow Server Component + auth cookie ก่อน |
| 5 | `top-sales-table` (server) + `Link` ไป detail | drill-down ทำงาน routing ก่อนเติม chart |
| 6 | `channel-donut` + `monthly-trend-chart` (client) | charts หลัง routing เสถียร |
| 7 | `period-filter` + `source-filter` (client) | URL state filtering ปิดงาน Phase 1B |
| 8 | Phase 1C — `[userId]/page.tsx` | detail page หลัง dashboard ครบ |

---

## Risks / Open items

1. **Recharts performance** — donut + line chart 2 ตัวบนหน้าเดียวมี
   re-render เยอะตอนเปลี่ยน filter URL → ใช้ React Compiler (เปิดใน
   `next.config.ts` แล้ว) ช่วย memoize ให้
2. **Auth ที่เพิ่งแก้** — ก่อนเริ่ม Phase 1B ต้องยืนยันว่า cookie
   handoff localhost:5173 ↔ localhost:3001 + `/auth/me` endpoint ใน
   Laravel ทำงานจริง (ทดสอบโดยเปิด `/dashboard` ผ่านได้)
3. **Top sales count** — Phase 1 จะแสดง top 10 — ถ้า dataset เล็ก
   อาจไม่ครบ 10 ใน period เดียว ต้อง handle empty state
4. **Source filter UX** — `cus_source` เป็น 4 ค่า + all = 5 options —
   ใช้ Select ก็พอ ไม่ต้องเป็น chip multiselect (Phase 1 ไม่รองรับ
   multi-source filter ในที่เดียวกัน — เลือกได้ทีละค่า)

---

## ขั้นตอนต่อไป

ก่อนเริ่ม implement — ยืนยันว่า:
- [ ] Auth flow (cookie + `/auth/me`) ทดสอบผ่านแล้ว เข้า
      `localhost:3001/dashboard` ได้
- [ ] OK ติด deps ของ shadcn (npm install ผ่าน Claude — ต้องขออนุญาตก่อน)

จากนั้นเริ่มจาก **Phase 1A — BE trend endpoint**
