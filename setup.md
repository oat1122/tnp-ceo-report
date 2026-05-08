# Setup

ขั้นตอน setup โปรเจกต์ **TNP CEO Report** (Next.js 16 + React 19 + Tailwind v4)

> สำหรับ phased plan ดู [`roadmap.md`](roadmap.md)

## ⚠️ ก่อนเริ่ม — Next.js 16 ใหม่กว่าที่คิด

Project ใช้ **Next.js 16** + **React 19** + **Tailwind v4** + **React Compiler**
ซึ่งใหม่มาก มี breaking change จาก Next.js 14/15 และ Tailwind v3

ตามที่ [`AGENTS.md`](AGENTS.md) เตือน:

> This is NOT the Next.js you know. APIs, conventions, and file structure may
> all differ from your training data. Read the relevant guide in
> `node_modules/next/dist/docs/` before writing any code.

**กฎปฏิบัติ:**

1. ก่อนเขียน middleware, route handler, server action, image optimization,
   หรือใช้ feature ใหม่ — เปิด `node_modules/next/dist/docs/` ดูก่อน
2. ถ้า AI เครื่องไหน (Claude/Copilot/ChatGPT) suggest pattern ที่ขัด
   กับเอกสารใน `node_modules/next/dist/docs/` — เชื่อเอกสาร
3. Tailwind v4 ไม่มี `tailwind.config.js` — config ผ่าน CSS (`@theme` block
   ใน `globals.css`)

## Prerequisites

- Node.js ≥ 20 LTS (Next.js 16 ต้องการ)
- npm 10+ หรือ pnpm 9+
- Laravel backend (`tnp-backend`) ทำงานที่ `http://localhost:8000`
- (Optional, future) tnp-notification ทำงานที่ `http://localhost:3000`

## What's already installed

```jsonc
// package.json (สถานะปัจจุบัน)
{
  "dependencies": {
    "next": "16.2.6",
    "react": "19.2.4",
    "react-dom": "19.2.4"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "tailwindcss": "^4",
    "typescript": "^5",
    "babel-plugin-react-compiler": "1.0.0",
    "eslint": "^9",
    "eslint-config-next": "16.2.6"
  }
}
```

`next.config.ts` เปิด React Compiler ไว้:

```ts
const nextConfig: NextConfig = {
  reactCompiler: true,
};
```

โครงสร้างพื้นฐาน:

```
src/
└── app/
    ├── favicon.ico
    ├── globals.css
    ├── layout.tsx
    └── page.tsx
```

Path alias `@/*` → `./src/*` (ใน `tsconfig.json`)

## Step 1 — Install required dependencies

ติด deps สำหรับ UI, charts, data, form, export

```bash
# UI components (shadcn/ui — supports Tailwind v4 + React 19)
npx shadcn@latest init
# เลือก: Style = New York | Base color = Slate | CSS variables = Yes

# Components ที่จะใช้บ่อย — install ตอนต้องการได้ทีหลัง
npx shadcn@latest add button card table dropdown-menu select dialog skeleton

# Chart components (shadcn-style, built on Recharts)
npx shadcn@latest add chart

# Data + form + utils
npm install @tanstack/react-query @tanstack/react-query-devtools
npm install react-hook-form @hookform/resolvers zod
npm install date-fns
npm install exceljs
npm install lucide-react   # icons (shadcn ใช้)
```

> **อย่าใช้ Tremor** ใน stack นี้ — Tremor v3 ออกแบบสำหรับ Tailwind v3 ไม่
> compat กับ Tailwind v4 + React 19 อย่างสมบูรณ์ ใช้ shadcn charts (built
> on Recharts) แทน

## Step 2 — Environment variables

ใช้ `.env.example` ที่อยู่ใน repo เป็น template แล้ว copy ไป `.env.local`:

```bash
cp .env.example .env.local
```

ขั้นต่ำที่ต้องมีใน `.env.local`:

```bash
# Server-only — ห้ามใส่ NEXT_PUBLIC_ prefix (จะรั่วไป browser)
LARAVEL_API_URL=http://localhost:8000/api/v1

# Public — name ของ cookie ที่ Laravel set
NEXT_PUBLIC_AUTH_COOKIE=authToken
```

หลักการ:

- `NEXT_PUBLIC_*` → exposed ไป browser. ใช้กับ URL ที่ browser ต้องเข้าถึง,
  cookie name, feature flag — **ห้ามใส่ secret**
- (no prefix) → server-only. ใช้กับ Laravel API URL (เพราะเรียกจาก
  middleware/Server Component เท่านั้น), HMAC secrets, internal hostnames

> รายละเอียดทุก var + ตาราง cross-repo secret mapping ดู
> [`.env.example`](.env.example) — มี comment อธิบายแต่ละช่อง

> Rules ที่ enforce: [`.claude/rules/env-and-secrets.md`](.claude/rules/env-and-secrets.md)

`.gitignore` มี exception ให้ commit `.env.example` ได้ (ตัว template) แต่
`.env.local` / `.env.production` / `.env` จะถูก ignore เสมอ — อย่าเอาออก:

```gitignore
.env*
!.env.example
```

## Step 3 — Folder structure

ขยายจากที่ Next scaffold ให้:

```
src/
├── app/
│   ├── (auth)/                  # group: ไม่มี layout dashboard
│   │   └── login/
│   │       └── page.tsx
│   ├── (dashboard)/             # group: มี sidebar layout
│   │   ├── layout.tsx
│   │   ├── page.tsx             # dashboard home
│   │   ├── sales/
│   │   │   └── page.tsx
│   │   ├── customers/
│   │   │   └── page.tsx
│   │   └── production/
│   │       └── page.tsx
│   ├── api/                     # Route Handlers (เมื่อต้องการ)
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                 # ลบหรือ redirect → /dashboard
│
├── components/
│   ├── ui/                      # shadcn-installed (มาจาก npx shadcn add)
│   ├── charts/                  # custom chart wrappers
│   └── reports/                 # report-specific blocks (KpiCard, ฯลฯ)
│
├── lib/
│   ├── laravel.ts               # API client wrapper
│   ├── auth.ts                  # token + user helpers
│   ├── format.ts                # Thai currency, date, number formatters
│   └── utils.ts                 # cn() helper (มาจาก shadcn init)
│
└── middleware.ts                # auth gate (ที่ src/ ระดับเดียวกับ app/)
```

`(auth)` และ `(dashboard)` คือ **route groups** ของ Next.js — เครื่องหมาย
วงเล็บไม่ contribute path. ใช้แยก layout ของ login (ไม่มี sidebar) ออกจาก
dashboard (มี sidebar)

## Step 4 — Laravel API client (`lib/laravel.ts`)

```ts
// src/lib/laravel.ts
const API_URL = process.env.LARAVEL_API_URL ?? "http://localhost:8000/api/v1";

type FetchOptions = RequestInit & {
  /** Next.js cache control */
  revalidate?: number | false;
};

export class LaravelError extends Error {
  constructor(public status: number, public body: unknown) {
    super(`Laravel API ${status}`);
  }
}

/**
 * Fetch wrapper. Pass `token` from cookies/server context — does NOT auto-pull
 * to keep this server-component-safe.
 */
export async function fetchLaravel<T = unknown>(
  path: string,
  options: FetchOptions & { token?: string } = {},
): Promise<T> {
  const { token, revalidate = 300, ...init } = options;

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
    next: revalidate === false ? undefined : { revalidate },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new LaravelError(res.status, body);
  }

  return res.json();
}
```

หลักการ: **ไม่ auto-pull token** — caller ต้องส่งมาเอง. ทำให้ Server
Components ทดสอบและ reason ง่าย และเลี่ยง side effects

## Step 5 — Auth middleware (`src/middleware.ts`)

```ts
// src/middleware.ts
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login"];
const COOKIE = process.env.NEXT_PUBLIC_AUTH_COOKIE ?? "authToken";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE)?.value;
  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  // Verify with Laravel — cache by Next.js fetch deduper
  try {
    const res = await fetch(`${process.env.LARAVEL_API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      // 60 sec cache: same token verified within 60s reuses the result
      next: { revalidate: 60 },
    });
    if (!res.ok) throw new Error("invalid");
    return NextResponse.next();
  } catch {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/health).*)"],
};
```

> ⚠️ **Next.js 16 อาจเปลี่ยน middleware API** — ก่อน paste โค้ดนี้
> ตรวจ `node_modules/next/dist/docs/` หา section "middleware"
> เพื่อยืนยัน signature ของ `NextRequest` / response API

## Step 6 — Auth flow

CEO Report ไม่ทำ login form เอง — redirect ไป tnp-frontend `/login`
แล้วกลับมาพร้อม token ใน cookie

ทาง option ที่ realistic ที่สุด:

**Option A: Share cookie domain (Production)**
- ทั้งสอง app อยู่ domain `*.tnp.com` หรือ subdomain เดียวกัน
- ตั้ง `Set-Cookie: ...; Domain=.tnp.com`
- tnp-frontend login → set cookie ที่ `.tnp.com` → tnp-ceo-report เห็นทันที

**Option B: Magic-link redirect (Development หรือ cross-domain)**
- tnp-ceo-report `/login` page → redirect ไป tnp-frontend `/login?return=...`
- tnp-frontend login เสร็จ → redirect กลับมาพร้อม `?token=...` ใน URL
- Server action เก็บ token ใส่ HttpOnly cookie แล้ว redirect ไป
  destination เดิม

ใน dev ทั้งคู่อยู่ `localhost` ต่าง port — cookie ไม่ share. ใช้ Option B
หรือ test โดย manually เซ็ต cookie ผ่าน devtools ก็ได้

## Step 7 — First page boilerplate

**`src/app/layout.tsx`** (root — ที่ scaffold มาให้):

```tsx
// (เก็บ scaffolded version ไว้ — แค่ใส่ Provider ของ react-query ถ้าต้องการ
// client features)
```

**`src/app/(dashboard)/layout.tsx`**:

```tsx
import { Sidebar } from "@/components/sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
```

**`src/app/(dashboard)/page.tsx`** — landing:

```tsx
import { cookies } from "next/headers";
import { fetchLaravel } from "@/lib/laravel";

export default async function DashboardHome() {
  const cookieStore = await cookies();
  const token = cookieStore.get(process.env.NEXT_PUBLIC_AUTH_COOKIE!)?.value;

  // Example: pull a tiny summary
  const summary = await fetchLaravel<{ total_revenue: number }>(
    "/reports/sales-summary?year=2026",
    { token, revalidate: 300 },
  );

  return (
    <div>
      <h1 className="text-3xl font-bold">CEO Dashboard</h1>
      <p className="mt-4 text-2xl">
        Total Revenue (2026):{" "}
        <strong>{summary.total_revenue.toLocaleString("th-TH")} บาท</strong>
      </p>
    </div>
  );
}
```

> ⚠️ **`cookies()` is async ใน Next.js 15+** — ต้อง `await` ก่อนเรียก
> `.get()`. ถ้า paste โค้ดเก่าจาก v13/v14 จะ crash

## Step 8 — Run dev

```bash
cd E:\tnp-ceo-report
npm run dev
```

เปิด `http://localhost:3000` (Next.js default port)

ถ้าพอร์ตชนกับ tnp-notification (`:3000`):

```bash
npm run dev -- -p 3001
```

หรือใส่ใน `package.json`:

```jsonc
"scripts": {
  "dev": "next dev -p 3001",
  ...
}
```

## Step 9 — Build + production

```bash
npm run build
npm start
```

Build output อยู่ที่ `.next/` (ห้าม commit — มีใน `.gitignore` แล้ว)

## Deployment notes

### Atom Host (ตอนนี้)

ทำ 2 อย่าง **ก่อนทำ feature** เพื่อกัน rework:

1. **ทดสอบ Atom plan รัน Node.js ได้ไหม** — login Atom panel ดูว่ามี
   "Node.js App" / "Application Manager" หรือเปล่า
2. **ถ้ารัน Node ได้:** deploy `next start` ผ่าน Atom Node app, ตั้งค่า port
   ตาม panel ระบุ
3. **ถ้ารัน Node ไม่ได้:** มี 2 ทางเลือก:
   - (a) ใช้ Next.js **static export** — เพิ่ม `output: "export"` ใน
     `next.config.ts` (เสีย Server Components, fetch ที่ client เท่านั้น)
   - (b) เร่งซื้อ VPS เล็ก ๆ ($5-10/เดือน) — Solo dev cost-effective

ทดสอบ deploy ตั้งแต่ Phase 0 ของ roadmap, อย่ารอ feature เสร็จ

### VPS (อนาคต)

```bash
# build + run via PM2
npm install -g pm2
npm run build
pm2 start npm --name "ceo-report" -- start
pm2 save
pm2 startup   # auto-start on reboot
```

nginx (อยู่บน VPS เดียวกับ Laravel + tnp-notification + tnp-frontend):

```nginx
server {
    listen 443 ssl;
    server_name tnp.com;

    location /api/v1/ {
        proxy_pass http://127.0.0.1:8000;
    }
    location /socket.io/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    location /ceo/ {
        proxy_pass http://127.0.0.1:3001;
    }
    location / {
        root /var/www/tnp-frontend/dist;
        try_files $uri /index.html;
    }
}
```

ใน Next.js ตั้ง `basePath: "/ceo"` ใน `next.config.ts` ถ้า deploy ใต้ path
นั้น (อ่านเอกสาร Next 16 ก่อนใส่ — `basePath` API อาจเปลี่ยน)

### Cookie domain (production)

ตั้ง Laravel ให้ issue cookie ที่ `.tnp.com`:

```php
// tnp-backend/config/session.php
'domain' => '.tnp.com',
```

จากนั้นทุก subdomain/path เห็น cookie ตัวเดียวกัน — auth share ได้

## API contract กับ Laravel

CEO Report เรียก Laravel ผ่าน endpoints ใหม่ที่จะเพิ่ม. ทุก response
ตามรูป

**Success:**
```json
{
  "success": true,
  "data": { /* report payload */ }
}
```

**Error:**
```json
{
  "success": false,
  "message": "...",
  "errors": { "field": ["msg"] }
}
```

ตรงกับ contract เดิมของ tnp-frontend (ดู
`E:\TNP-FormHelpers\.claude\rules\api-contract.md`) — ห้ามแตกต่าง

Endpoints ที่จะเพิ่ม (Phase 1+):

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/reports/sales-summary?year&month` | Sales KPI + chart |
| GET | `/api/v1/reports/customer-metrics?year` | Customer pipeline |
| GET | `/api/v1/reports/production-status` | Live production state |
| GET | `/api/v1/reports/outstanding-receivables` | Unpaid invoices |
| GET | `/api/v1/reports/telesales-performance?from&to` | Sales team KPI |

ใส่ใน Laravel ที่ `app/Http/Controllers/Api/V1/Report/ReportController.php`,
register routes ใน `routes/api.php` ใต้ `auth:sanctum` middleware

## Debugging tips

- **ESLint errors** → `npm run lint` ก่อน commit
- **Server Component error** ที่ browser → ดู terminal ที่รัน
  `npm run dev` (error อยู่ฝั่ง server ไม่ใช่ browser console)
- **`cookies()` / `headers()` is async** → ต้อง `await`
- **Path alias `@/*`** ใช้ที่ไหนก็ได้: `import { x } from "@/lib/laravel"`
- **Tailwind class ไม่ apply** → check `globals.css` มี `@import "tailwindcss"`
  ที่ top
- **เปิด React Query devtools** ตอน dev: `<ReactQueryDevtools />` ใน root
  layout

## What NOT to do

- ❌ **อย่า connect MySQL ตรง** จาก Next.js — ทุก data ผ่าน Laravel API
- ❌ **อย่าใส่ NextAuth.js** — middleware ตัวเล็กพอแล้ว, NextAuth เพิ่ม
  config + DB schema ที่ไม่จำเป็น
- ❌ **อย่าใช้ `'use client'` พร่ำเพรื่อ** — Server Components คือจุดแข็ง
  ของ Next.js 16, ใช้ `'use client'` เฉพาะที่ต้องการ interactivity (form,
  dropdown, modal)
- ❌ **อย่า commit `.env.local`, `.next/`, `node_modules/`** — มีใน
  `.gitignore` แล้วแต่ตรวจซ้ำ
- ❌ **อย่าเขียน `socket.io` client ใน app นี้** — ถ้าต้อง realtime ใช้
  tnp-notification ที่มีอยู่แล้ว, redirect ผ่านมัน
- ❌ **อย่าเพิ่ม Fastify backend แยก** — Next.js Route Handlers / Server
  Actions ครอบคลุมแล้ว

## Where to look when stuck

1. `node_modules/next/dist/docs/` — ground truth ของ Next.js 16
2. https://ui.shadcn.com — component reference
3. https://tailwindcss.com/docs — Tailwind v4 syntax (ต่างจาก v3)
4. https://recharts.org — chart props
5. https://tanstack.com/query/latest — React Query
6. `E:\TNP-FormHelpers\.claude\rules\` — TNP-wide contracts (auth, API, file
   upload, etc.)
7. `E:\tnp-frontend\src\hooks\useSocketNotification.js` — pattern reference
   ถ้าต้องเชื่อม notification

---

ถ้าใช้งานพบปัญหา update ไฟล์นี้เพิ่มที่ section "Debugging tips" — บันทึกให้
อนาคต-คุณ (และ Claude session ใหม่) ใช้
