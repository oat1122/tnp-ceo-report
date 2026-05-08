# Architecture

This document explains the architectural philosophy of `tnp-ceo-report` —
**why** the structure looks the way it does, what to **add as the project
grows**, and what to **never add**.

For day-to-day "do this, don't do that" rules, see
[`.claude/rules/`](.claude/rules/). For the phased build plan see
[`roadmap.md`](roadmap.md). For installation steps see
[`setup.md`](setup.md). This file is the rationale behind those.

## Project nature

`tnp-ceo-report` is intentionally **small, read-heavy, and integration-shaped**:

- **Read-heavy** — almost all pages render reports from data Laravel
  already owns. Few mutations, no realtime, no user management here.
- **Hybrid data access** — reads go directly to MySQL via Drizzle ORM
  (read-only user); writes / auth / sensitive actions go through Laravel
  API. Schema migrations stay 100% in Laravel.
- **Integration-shaped** — entry/exit points are HTTP calls to Laravel
  + direct DB reads + (eventually) sockets to `tnp-notification`.
- **Solo dev** — pattern complexity must justify itself by time saved,
  not by elegance. Report business logic lives in TypeScript here, not
  duplicated in PHP.

These four properties shape every decision below. When a proposed change
adds write paths to MySQL or runs a migration from this repo, stop and
re-read [`.claude/rules/db-access.md`](.claude/rules/db-access.md).

## Hybrid data access — when Laravel API vs when Drizzle

This is the single most important architectural decision in this repo.
Get it wrong and either schema drift breaks reports or audit/observers
silently fail to fire.

```
                       ┌──────────────────────────┐
                       │  tnp-ceo-report          │
                       │  (Next.js + TypeScript)  │
                       └────────┬─────────────────┘
                                │
                ┌───────────────┴────────────────┐
                │                                │
            READS only                     WRITES / AUTH / sensitive
                │                                │
        Drizzle ORM                        fetchLaravel()
        (read-only MySQL user)             (HTTP → Laravel API)
                │                                │
                ▼                                ▼
         ┌──────────────┐               ┌──────────────────┐
         │   MySQL      │               │   Laravel        │
         │   tnpdb_*    │◄──migrations──┤   tnp-backend    │
         └──────────────┘               └──────────────────┘
                ▲                                │
                └────────── owned by ────────────┘
```

| You're doing...                              | Path                         |
| -------------------------------------------- | ---------------------------- |
| Aggregating sales for a chart                | Drizzle (read)               |
| Joining customers + quotations for a table   | Drizzle (read)               |
| Verifying the auth token                     | `fetchLaravel("/auth/me")`   |
| Marking a report as "exported"               | `fetchLaravel(POST ...)`     |
| Logging who viewed a report                  | `fetchLaravel(POST ...)`     |
| Adding a new column                          | Laravel migration            |
| Renaming a column                            | Laravel migration → re-pull  |

Two non-negotiables:

1. **Reads through Drizzle use a read-only DB user** — physical guarantee
   the connection can't write even if a future bug calls `db.insert()`.
2. **Migrations belong only to Laravel** — `drizzle-kit pull` is the only
   permitted Drizzle CLI command. `push`, `generate`, and `migrate` are
   forbidden in this repo.

## Why we don't use NestJS-style structure

NestJS is a great framework for standalone Node.js backends —
class-based controllers, dependency injection container, decorators for
validation. Porting that pattern into Next.js App Router fights the
framework on every front.

| Aspect           | NestJS                                  | Next.js App Router                                  |
| ---------------- | --------------------------------------- | --------------------------------------------------- |
| Routing          | Manual via `@Controller('/path')`       | File-based: `app/sales/page.tsx` IS the route       |
| HTTP handler     | `*.controller.ts` class methods         | `page.tsx` (UI) or `route.ts` (raw HTTP)            |
| Mutations        | Controller method + service             | Server Actions co-located with UI                   |
| Validation       | `class-validator` + `@IsString()`       | Zod schemas (no decorators needed)                  |
| DI               | TSyringe-like container                 | Plain ES module imports                             |
| Module wiring    | `@Module({ providers: [...] })`         | Automatic via App Router file structure             |

The Next.js features in the right column exist precisely so you don't
need the patterns in the left column. Adding NestJS conventions on top
duplicates the routing concept and removes the "co-location" benefit
that makes Next.js productive.

## Current structure

```
[project root]
├── drizzle.config.ts                   # `npm run db:pull` config (pull-only — no push/generate)
├── package.json
├── next.config.ts                      # reactCompiler: true
└── src/
    │
    ├── app/                            # Next.js App Router (file-based routing)
    │   ├── (auth)/                     # route group: pages without dashboard layout
    │   │   └── login/
    │   │       └── page.tsx            # /login (placeholder → tnp-frontend)
    │   │
    │   ├── (dashboard)/                # route group: pages with sidebar
    │   │   ├── layout.tsx              # sidebar + main wrapper
    │   │   ├── dashboard/
    │   │   │   └── page.tsx            # /dashboard (home)
    │   │   │
    │   │   └── <feature>/              # add new feature folders here, e.g.:
    │   │       sales/                  # /sales (Phase 1 — sales report)
    │   │       ├── page.tsx            # the route
    │   │       ├── _components/        # private to this route
    │   │       │   ├── revenue-chart.tsx
    │   │       │   ├── kpi-row.tsx
    │   │       │   └── top-customers-table.tsx
    │   │       ├── _queries.ts         # ← Drizzle SELECT (reads from MySQL)
    │   │       ├── _actions.ts         # ← Server Actions (writes via Laravel API)
    │   │       └── _schemas.ts         # ← Zod schemas + inferred types
    │   │
    │   ├── api/                        # external HTTP endpoints (webhooks only)
    │   ├── globals.css                 # Tailwind v4 + @theme tokens
    │   ├── layout.tsx                  # root: font, ThemeProvider, QueryProvider, Toaster
    │   └── page.tsx                    # / → redirect("/dashboard")
    │
    ├── components/
    │   ├── ui/                         # shadcn primitives (Button, Card, Sonner, ...)
    │   ├── providers/                  # client-side provider wrappers
    │   │   ├── query-provider.tsx      #   TanStack Query
    │   │   └── theme-provider.tsx      #   next-themes
    │   └── shared/                     # cross-route components
    │       └── sidebar.tsx
    │
    ├── lib/                            # framework-agnostic helpers
    │   ├── db/                         # ⭐ Drizzle ORM — reads only
    │   │   ├── index.ts                #   connection pool + drizzle instance
    │   │   └── schema.ts               #   generated by `npm run db:pull`
    │   ├── laravel.ts                  # HTTP wrapper — writes + auth via Laravel API
    │   ├── auth.ts                     # cookie/token helpers
    │   ├── format.ts                   # Thai currency/date formatters
    │   ├── utils.ts                    # cn() from shadcn (clsx + tailwind-merge)
    │   └── env.ts                      # validated env access (boot-time fail-fast)
    │
    ├── hooks/                          # client hooks (rare in server-first project)
    ├── store/                          # client state (Zustand if needed)
    └── middleware.ts                   # auth gate (verifies Sanctum token via Laravel)
```

### Two-track data access — at a glance

```
Reads  (reports, charts, tables)        →  src/lib/db/    →  MySQL (read-only user)
Writes (login, mark-as-exported, …)     →  src/lib/laravel.ts  →  Laravel API → MySQL
```

This split is enforced by [`.claude/rules/db-access.md`](.claude/rules/db-access.md)
and [`.claude/rules/laravel-api-client.md`](.claude/rules/laravel-api-client.md).
The MySQL user used by `lib/db/` has only `SELECT` privileges as a physical
guarantee.

## Layer rules

### `app/` — Next.js routing + pages

- Every folder under `app/` (with `page.tsx` inside) becomes a route.
- Use **route groups** `(name)` to share a layout without affecting the
  URL: `(dashboard)/sales` → `/sales`, not `/(dashboard)/sales`.
- Subfolders prefixed with `_` are **private** to that route — Next.js
  does not turn them into routes. Use this for `_components/`,
  `_queries.ts`, etc. that should not be reachable via URL.
- Don't put generic UI primitives here — those go in `src/components/ui/`.

### `app/<route>/_queries.ts` — service layer (Drizzle reads)

Server-side data fetchers. Called from `page.tsx`. Use **Drizzle directly**
for SELECT queries — this is where TypeScript business logic lives. No
HTTP hop, no Laravel round-trip:

```ts
// app/(dashboard)/sales/_queries.ts
import "server-only";
import { and, eq, isNull, sum } from "drizzle-orm";
import { db } from "@/lib/db";
import { quotations } from "@/lib/db/schema";

export async function getSalesSummary(year: number) {
  const [row] = await db
    .select({ totalRevenue: sum(quotations.totalAmount) })
    .from(quotations)
    .where(
      and(
        isNull(quotations.deletedAt),       // ← see db-access.md soft-delete rule
        eq(quotations.status, "completed"),
        // year filter…
      ),
    );
  return row;
}
```

This file replaces the NestJS "service" — but as plain functions, not a
class with DI. If queries grow past ~150 lines, split into `_queries/`
folder with sub-files.

### `app/<route>/_actions.ts` — Server Actions (writes via Laravel)

Mutations. Top-of-file `"use server"`. Imported by client components or
used as form actions. **Always go through `fetchLaravel` — never
`db.insert`/`update`/`delete`** (the read-only DB user would reject it
anyway, but the rule is to preserve Laravel observers + audit):

```ts
// app/(dashboard)/sales/_actions.ts
"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { fetchLaravel } from "@/lib/laravel";
import { env } from "@/lib/env";

export async function markSalesReportExported(reportId: number) {
  const token = (await cookies()).get(env.AUTH_COOKIE)?.value;

  await fetchLaravel(`/reports/sales/${reportId}/exported`, {
    method: "POST",
    token,
    revalidate: false,
  });

  revalidatePath("/sales");
}
```

This replaces NestJS controller methods that handle POST/PUT/DELETE.

### `app/<route>/_schemas.ts` — Zod schemas (DTOs)

Input/output validation + type inference:

```ts
// app/(dashboard)/sales/_schemas.ts
import { z } from "zod";

export const SalesFilterSchema = z.object({
  year: z.number().int().min(2020).max(2030),
  month: z.number().int().min(1).max(12).optional(),
});
export type SalesFilter = z.infer<typeof SalesFilterSchema>;
```

Used in Server Actions for validation, in pages for typed search params,
in components for form state.

### `app/<route>/_components/` — route-private UI

Components that only this route uses. If a component starts being
imported by 2+ routes, move it to `src/components/shared/`.

### `components/ui/` — shadcn primitives

Installed via `npx shadcn@latest add <name>`. Don't hand-write
components here — they're managed by the shadcn CLI.

### `components/shared/` — cross-route components

Header, Sidebar, layout helpers. Shared by all `(dashboard)` routes via
the layout, or imported across multiple routes.

### `lib/` — framework-agnostic helpers

- No React, no Next.js-specific imports (other than env reading).
- Pure functions where possible.
- The Laravel API client lives here as the single point of HTTP egress
  (see [`.claude/rules/laravel-api-client.md`](.claude/rules/laravel-api-client.md)).

### `hooks/` and `store/` — client-side concerns

- `hooks/` — custom React hooks (`"use client"` usually). Rare in this
  project.
- `store/` — Zustand or Jotai if needed. Default to URL state and
  React Query first.

## NestJS terms → Next.js equivalents

| NestJS concept    | Next.js way                              | Lives in                      |
| ----------------- | ---------------------------------------- | ----------------------------- |
| Module folder     | Route folder                             | `app/(dashboard)/<feature>/`  |
| Controller        | `page.tsx` (UI) or `route.ts` (HTTP)     | route folder                  |
| Service           | `_queries.ts` or `_service.ts`           | route folder                  |
| DTO               | Zod schema (input + inferred type)       | `_schemas.ts`                 |
| Database schema   | n/a — Laravel owns DB                    | (Laravel migrations)          |
| Action / Command  | Server Action                            | `_actions.ts`                 |
| Guard             | `middleware.ts` + Server Action validate | root + per-action             |
| Pipe              | Zod parse in Server Action               | inline                        |
| DI provider       | Plain ES module imports                  | `lib/`                        |

Same separation of concerns, different vocabulary — and one fewer
abstraction layer (the DI container).

## Roadmap — what to add when

This project is small. Most additions should follow the path of least
resistance, not preempt future scale.

### When the route folder gets crowded

Split the route into sub-files using the same `_` prefix:

```
app/(dashboard)/sales/
├── page.tsx
├── _queries/
│   ├── index.ts                  # re-export public queries
│   ├── sales-summary.ts
│   └── top-customers.ts
├── _actions/
│   ├── index.ts
│   └── refresh.ts
└── _components/
    ├── revenue-chart.tsx
    ├── kpi-row/
    │   ├── index.tsx
    │   ├── revenue-card.tsx
    │   └── orders-card.tsx
    └── top-customers-table.tsx
```

Trigger: folder has 8+ files OR a single file passes ~300 lines.

### When the same component appears in 2+ routes

Move from `app/.../<route>/_components/foo.tsx` to
`src/components/shared/foo.tsx`. Don't preemptively share — rule of
three (see two duplications, abstract on the third).

### When Laravel API needs typed responses

Add a co-located `_types.ts` if specific to one route, or extend
`lib/laravel.ts` with a `LaravelResponse<T>` generic type. Don't create
a `dto/` directory at root — that's the NestJS instinct showing.

### When the project gets observability

Add `lib/telemetry.ts` (or `instrumentation.ts` per Next.js docs).
Server-side only — don't ship metric collectors to the browser.

### When you legitimately need a separate backend

If you ever need long-running jobs, queue workers, or a websocket
server, **don't add Fastify alongside Next.js in this repo**. Instead:

- Use Laravel queues (already exists for the system) for jobs.
- Use the existing `tnp-notification` for socket emit. Add a notify
  endpoint there for the new event.
- If neither fits, propose a brand-new sibling repo (the way
  `tnp-notification` was created) — don't bolt onto this one.

## What NOT to add — ever

| Pattern                                         | Why not                                                                                                    |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **NextAuth.js / Auth.js / Lucia**               | Laravel Sanctum is the auth source. NextAuth brings session storage + provider config we don't need.       |
| **DB writes from Drizzle** (insert/update/delete) | Laravel owns invariants, observers, and audit. The connecting MySQL user is read-only as a hard guarantee. |
| **`drizzle-kit push` / `generate` / `migrate`** | Schema lives in Laravel migrations only. We `pull` to introspect; we never push back.                      |
| **Prisma / TypeORM / mysql2-direct anywhere except `lib/db/`** | One driver, one wrapper. Drizzle in `lib/db/index.ts` is the only DB egress.                  |
| **Class-based DTOs with `class-validator`**     | Requires `experimentalDecorators` and `reflect-metadata`, fights SWC. Use Zod.                             |
| **DI container** (TSyringe, Inversify)          | Plain ES imports + Next.js conventions cover this.                                                         |
| **Repository layer** (`src/repositories/`)      | Drizzle queries co-located in `_queries.ts` already do this.                                               |
| **NestJS-style `@Module()` decorators**         | App Router file structure already does this.                                                               |
| **Fastify alongside Next.js**                   | Server Components + Server Actions + Route Handlers cover the HTTP surface.                                |
| **Redux for server state**                      | React Query (TanStack) handles client-side server state. URL params handle filter state.                   |
| **A `pages/` directory**                        | Next.js 16 is App Router. `pages/` is the legacy router.                                                   |
| **`tailwind.config.js` / `.ts`**                | Tailwind v4 configures via CSS `@theme` block. Adding the JS config silently breaks v4.                    |

Each row's reasoning links to one of the rules in
[`.claude/rules/`](.claude/rules/). If someone (including future-you)
wants any of these, the order is:

1. Read this file (you're already here).
2. Identify the **concrete pain** the proposed pattern relieves. "It's
   how NestJS does it" is not a pain.
3. Check whether the existing structure (Server Actions, Zod, route
   folders) already covers it.

## Decision framework

When tempted to add a layer or abstraction, ask three questions:

1. **What pain does this relieve?** If you can't name a concrete pain,
   don't add it.
2. **Are there at least 2 (preferably 3) duplications?** Rule of three.
   See the duplication twice; abstract on the third occurrence.
3. **If we cut this abstraction, who suffers?** If the answer is
   "nobody, just slightly less elegant" → don't add.

This project is solo dev + read-heavy + Laravel-backed. Most cleverness
is overhead. The rules in `.claude/rules/` exist specifically to keep
that overhead out.

## Why Next.js conventions fit

Next.js App Router is built around **co-location + file-system routing**:

- The route file IS the controller — no separate controller class needed.
- Private folders (`_*`) keep route-specific code next to the route.
- Server Components remove the "should this run on server or client"
  decision tree (default = server).
- Server Actions remove the "do I need a route handler for this
  mutation" decision (default = no, write a Server Action).

Every pattern in this file leans into those conventions. Every pattern
in the "do not add" list works against them. That's not a coincidence —
it's the design rule.

## Related

- [`AGENTS.md`](AGENTS.md) — Next.js 16 breaking-change warning.
- [`setup.md`](setup.md) — installation, env vars, deploy.
- [`roadmap.md`](roadmap.md) — phased build plan.
- [`.env.example`](.env.example) — environment template + cross-repo
  secret mapping.
- [`.claude/rules/`](.claude/rules/) — day-to-day enforcement (auth,
  Laravel client, env, server-first, Next.js 16 caveats).
- `E:\TNP-FormHelpers\.claude\rules\` — TNP-wide cross-repo contracts
  (api-contract, auth-flow, datetime, file-upload, env-mapping, socket).
