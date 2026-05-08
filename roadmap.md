# Roadmap

แผนพัฒนา **TNP CEO Report** — internal dashboard สำหรับ CEO อ่าน
report จาก TNP system

> สำหรับ stack rationale + integration กับ tnp-frontend / tnp-backend /
> tnp-notification ดู [`setup.md`](setup.md)

## เป้าหมาย

ให้ CEO เปิด `report.tnp.com` (หรือ path `/ceo/`) แล้วเห็น dashboard ที่:

- โหลดเร็ว (Server Components → HTML พร้อม data ก้อนเดียว)
- มี KPI หลัก, chart, table, export PDF/Excel ได้
- Auth ผ่าน Sanctum token เดียวกับ tnp-frontend (ไม่ต้อง login ซ้ำเมื่ออยู่
  domain เดียวกัน)
- Mobile-friendly (CEO อาจดูจากมือถือ)

## Constraints

- **Solo dev** — เลือก stack ที่ minimum maintenance
- **Atom Host ตอนนี้, VPS อนาคต** — Phase 1 ออกแบบให้ deploy ทั้ง 2 ทางได้
- **DB อยู่ Laravel** — ไม่ connect MySQL ตรง ห้าม. เรียกผ่าน Laravel API หมด
- **Auth source = Laravel Sanctum** — ใช้ middleware verify ผ่าน
  `/api/v1/auth/me`

## Phases

### Phase 0 — Foundation (1-2 วัน)

จัด project ให้ build ได้ก่อนทำ feature

- [ ] อ่าน `node_modules/next/dist/docs/` ส่วนที่จะใช้ (App Router,
      middleware, server actions) เพราะ Next.js 16 มี breaking change
      จาก v14/v15 ที่ผมรู้
- [ ] ติดตั้ง dependencies เพิ่ม:
  - [ ] `shadcn/ui` (init + เลือก components ที่ใช้)
  - [ ] `recharts` (สำหรับ charts ที่ shadcn ไม่มี)
  - [ ] `@tanstack/react-query` (client-side data fetching เมื่อ Server
        Component ไม่พอ)
  - [ ] `react-hook-form` + `zod` (สำหรับ filter form)
  - [ ] `date-fns` (formatting + locale ไทย)
  - [ ] `exceljs` (export Excel)
- [ ] Setup folder structure:
  ```
  src/
  ├── app/
  │   ├── (auth)/login/page.tsx
  │   ├── (dashboard)/
  │   │   ├── layout.tsx
  │   │   ├── page.tsx           # /
  │   │   ├── sales/page.tsx
  │   │   ├── customers/page.tsx
  │   │   └── production/page.tsx
  │   ├── api/                   # Route Handlers (ถ้าต้อง)
  │   ├── globals.css
  │   └── layout.tsx
  ├── components/
  │   ├── ui/                    # shadcn-installed components
  │   ├── charts/                # custom chart wrappers
  │   └── reports/               # report-specific blocks
  ├── lib/
  │   ├── laravel.ts             # Laravel API client
  │   ├── auth.ts                # token helpers
  │   └── format.ts              # currency, date, number
  └── middleware.ts              # auth gate
  ```
- [ ] `lib/laravel.ts` — wrapper around `fetch` ที่ใส่ `Authorization`
      header + handle 401
- [ ] `middleware.ts` — verify token กับ Laravel `/api/v1/auth/me`,
      cache 60 sec, redirect ถ้าไม่ valid
- [ ] `app/(dashboard)/layout.tsx` — sidebar nav + header + user menu
- [ ] `.env.local` setup (LARAVEL_API_URL, etc.)
- [ ] ลอง deploy build เปล่า ๆ ขึ้น Atom host เพื่อ confirm
      deployment workflow ก่อนเสีย time ทำ feature

**Definition of done:** เปิด `localhost:3001` เห็น layout ว่าง,
middleware redirect ไป login ถ้าไม่มี token, ใส่ valid token แล้วเข้าได้

### Phase 1 — First report (1 สัปดาห์)

ทำ report แรก: **Sales Summary** (เป็น report ที่ CEO น่าจะอยากเห็นก่อน
และ data มีอยู่แล้วใน Laravel)

- [ ] คุย CEO 30 นาที ว่าอยากเห็น metric อะไร (revenue, orders, top
      customers, ฯลฯ)
- [ ] เพิ่ม controller ใน Laravel:
      `app/Http/Controllers/Api/V1/Report/ReportController.php`
- [ ] Endpoint: `GET /api/v1/reports/sales-summary?year=YYYY&month=MM`
- [ ] Response shape (ตกลงล่วงหน้าใน `setup.md` API contract section):
  ```json
  {
    "success": true,
    "data": {
      "total_revenue": 2450000,
      "total_orders": 142,
      "average_order_value": 17253,
      "monthly_breakdown": [
        { "month": "2026-01", "revenue": 320000, "orders": 18 }
      ],
      "top_customers": [
        { "name": "ABC Co.", "revenue": 480000, "orders": 12 }
      ]
    }
  }
  ```
- [ ] หน้า `/sales`:
  - [ ] 3-4 KPI cards (revenue, orders, AOV, growth)
  - [ ] Area chart รายเดือน
  - [ ] Top customers table
  - [ ] Year/month filter (URL query params, server-fetched)
- [ ] ทำเป็น Server Component — data fetch ที่ server, render HTML ครั้งเดียว
- [ ] Add caching: `next: { revalidate: 300 }` (5 นาที — CEO report ไม่
      ต้อง realtime)

**Definition of done:** CEO เปิดหน้า `/sales` เห็น report จริง, เปลี่ยน
year ได้, โหลดไม่เกิน 2 วินาที

### Phase 2 — ขยาย reports (1-2 สัปดาห์)

เพิ่ม reports ตามที่ CEO ขอ ทำทีละตัว ตาม pattern ที่ Phase 1 วาง

ตัวเลือก reports ที่น่าจะใช้:
- [ ] **Customer Pipeline** — ลูกค้าใน CRM (allocation, conversion rate)
- [ ] **Production Status** — งานในไลน์ผลิต (จาก MaxSupply / MonitorProduction
      module)
- [ ] **Outstanding Receivables** — invoice ค้างชำระ (จาก Accounting)
- [ ] **Telesales Performance** — KPI ของทีม sale (จาก Notebook module)

แต่ละ report ทำตาม pattern เดียวกัน:
1. คุย CEO ว่าจะให้เห็น metric อะไร
2. เพิ่ม controller method ใน Laravel
3. เพิ่ม page ใน `app/(dashboard)/`
4. KPI cards + charts + table
5. URL filter ผ่าน query params

### Phase 3 — Polish + Production (1 สัปดาห์)

- [ ] **Export PDF** — ใช้ browser print ก่อน (CSS `@media print` styling),
      ทดสอบกับ Chrome/Edge ที่ CEO ใช้
- [ ] **Export Excel** — ใส่ปุ่ม "Download Excel" ใน report ที่ CEO request
      (ใช้ `exceljs`)
- [ ] **Mobile layout** — ตรวจ Tailwind responsive ที่ width 375px
- [ ] **Dark mode** (optional) — shadcn รองรับ built-in
- [ ] **Loading states** — Suspense boundary + skeleton screens
- [ ] **Error states** — error.tsx ของ Next.js 16
- [ ] **Empty states** — เมื่อ filter แล้วไม่มี data
- [ ] **Logging** — minimal: console error → Sentry หรือ log file (Phase 4
      ค่อยทำจริงจัง)
- [ ] **README + this roadmap update** — บันทึกว่าทำอะไรเพิ่มจาก Phase 2

### Phase 4 — VPS migration + monorepo integration (เมื่อพร้อม)

ทำเมื่อตัดสินใจซื้อ VPS แล้ว

- [ ] ย้าย Laravel + tnp-frontend + tnp-notification + tnp-ceo-report
      ขึ้น VPS เดียวกัน
- [ ] ตั้ง nginx reverse proxy:
  ```nginx
  /api/v1/      → Laravel    :8000
  /socket.io/   → Notify     :3000
  /ceo/         → Next.js    :3001
  /             → tnp-frontend (static)
  ```
- [ ] HTTPS ผ่าน Let's Encrypt (ฟรี + auto renewal)
- [ ] PM2 ecosystem file ครอบทุก Node service
- [ ] Cron nightly DB backup (เก็บ 7 วัน rolling)
- [ ] Update tnp-frontend menu — เพิ่ม link ไป `/ceo/`
- [ ] (Optional) ตั้ง pnpm workspace ที่ `E:\TNP-FormHelpers\` ครอบทุก project,
      สร้าง `packages/tnp-ui` ถ้ามี shared component กลางที่อยากใช้ทุกที่

### Phase 5 (อนาคต) — Strangler migration

เมื่อ CEO report stable แล้วมีเวลา ค่อยพิจารณาย้าย feature อื่นจาก
tnp-frontend → tnp-ceo-report (หรือ project ใหม่ที่ใช้ stack เดียวกัน)
แต่อย่ารีบ — ของที่ทำงานอยู่อย่าแตะ

## Non-goals (ที่ตั้งใจไม่ทำ)

- ❌ **ไม่ทำ realtime** — report freshness 5 นาทีพอ ใช้ revalidate
- ❌ **ไม่ทำ user management ในนี้** — Laravel ดูแล user/role อยู่แล้ว
- ❌ **ไม่ connect MySQL ตรง** — DB ownership อยู่ที่ Laravel
- ❌ **ไม่ใช้ NextAuth** — overkill, custom middleware พอ
- ❌ **ไม่ทำ multi-tenant** — มี CEO คนเดียวอ่าน
- ❌ **ไม่ทำ A/B testing / feature flags** — solo dev, scope creep
- ❌ **ไม่เพิ่ม Fastify** — Next.js handle ทั้ง frontend + backend ได้

## Risk + mitigation

| ความเสี่ยง | ทาง mitigate |
|---|---|
| Next.js 16 breaking change ที่ผมไม่รู้ | อ่าน `node_modules/next/dist/docs/` ก่อน + ทดสอบ deploy ตั้งแต่ Phase 0 |
| Tailwind v4 + ของ third-party ไม่เข้ากัน | ใช้ shadcn/ui (officially supports v4) แทน Tremor |
| Atom Host run Node.js ไม่ได้ | Phase 0 deploy test ทันที — ถ้าไม่ได้ ใช้ static export ก่อน |
| Sanctum token หาย/หมดอายุระหว่างใช้ | middleware redirect login + cache TTL 60 sec |
| Laravel API ช้าทำ Server Component ค้าง | revalidate cache 5 นาที + timeout 5 sec ที่ fetch |
| Solo dev burnout | ทำ Phase 1 ให้ใช้งานได้ก่อน, อย่ารอ "perfect" |

## Success metric

- **Phase 1 done** = CEO เปิด `/sales` ใช้งานได้
- **Phase 3 done** = CEO ไม่ขออะไรเพิ่ม 2 สัปดาห์ติด
- **Phase 4 done** = ทุก service บน VPS เดียวกัน, HTTPS ทำงาน, automated
  backup รัน
