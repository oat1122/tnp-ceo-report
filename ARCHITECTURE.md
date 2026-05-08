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
- **Stateless w.r.t. data** — no DB. Persistence is Laravel's job. Auth
  source of truth is Laravel.
- **Integration-shaped** — entry/exit points are HTTP calls to Laravel
  and (eventually) socket connections to `tnp-notification`. Almost no
  business logic of its own.
- **Solo dev** — pattern complexity must justify itself by time saved,
  not by elegance.

These four properties shape every decision below. When a proposed change
adds state, embeds business logic, or pushes the project past "small",
reconsider whether it belongs in this repo at all.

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
src/
├── app/                                # Next.js App Router (file-based routing)
│   ├── (auth)/                         # route group: pages without dashboard layout
│   │   └── login/page.tsx
│   │
│   ├── (dashboard)/                    # route group: pages with sidebar
│   │   ├── layout.tsx                  # sidebar + header (server component)
│   │   ├── page.tsx                    # dashboard home (/)
│   │   │
│   │   ├── sales/                      # one feature = one folder
│   │   │   ├── page.tsx                # the route (replaces "controller")
│   │   │   ├── _components/            # private to this route
│   │   │   │   ├── revenue-chart.tsx
│   │   │   │   ├── kpi-row.tsx
│   │   │   │   └── top-customers-table.tsx
│   │   │   ├── _queries.ts             # service layer: data fetching
│   │   │   ├── _actions.ts             # mutations: Server Actions
│   │   │   └── _schemas.ts             # DTOs: Zod schemas + types
│   │   │
│   │   ├── customers/
│   │   │   ├── page.tsx
│   │   │   ├── [id]/page.tsx           # dynamic detail route
│   │   │   ├── _components/
│   │   │   ├── _queries.ts
│   │   │   └── _schemas.ts
│   │   │
│   │   ├── production/
│   │   └── ...
│   │
│   ├── api/                            # only when external HTTP needed (webhooks)
│   ├── globals.css
│   ├── layout.tsx                      # root layout
│   └── page.tsx                        # / (redirects to dashboard)
│
├── components/
│   ├── ui/                             # shadcn primitives (Button, Card, Input)
│   └── shared/                         # cross-route components (Header, Sidebar)
│
├── lib/                                # framework-agnostic helpers
│   ├── laravel.ts                      # API wrapper — single point of HTTP egress
│   ├── auth.ts                         # token helpers
│   ├── format.ts                       # Thai currency/date formatters
│   ├── utils.ts                        # cn() from shadcn
│   └── env.ts                          # validated env access
│
├── hooks/                              # client hooks (rare in server-first project)
├── store/                              # client state (Zustand if used)
└── middleware.ts                       # auth gate
```

## Layer rules

### `app/` — Next.js routing + pages

- Every folder under `app/` (with `page.tsx` inside) becomes a route.
- Use **route groups** `(name)` to share a layout without affecting the
  URL: `(dashboard)/sales` → `/sales`, not `/(dashboard)/sales`.
- Subfolders prefixed with `_` are **private** to that route — Next.js
  does not turn them into routes. Use this for `_components/`,
  `_queries.ts`, etc. that should not be reachable via URL.
- Don't put generic UI primitives here — those go in `src/components/ui/`.

### `app/<route>/_queries.ts` — service layer (data fetching)

Server-side data fetchers. Called from `page.tsx`. Receives token
explicitly:

```ts
// app/(dashboard)/sales/_queries.ts
import { fetchLaravel } from "@/lib/laravel";

export async function getSalesSummary(token: string, year: number) {
  return fetchLaravel<{ /* ... */ }>(
    `/reports/sales-summary?year=${year}`,
    { token }
  );
}
```

This file replaces the NestJS "service" — but as plain functions, not a
class with DI. If queries grow past ~150 lines, split into `_queries/`
folder with sub-files.

### `app/<route>/_actions.ts` — Server Actions

Mutations. Top-of-file `"use server"`. Imported by client components or
used as form actions:

```ts
// app/(dashboard)/sales/_actions.ts
"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export async function refreshSalesCache() {
  const token = (await cookies()).get(/* ... */)?.value;
  // call Laravel, revalidate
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
| **Direct DB driver** (`mysql2`, Prisma, Drizzle)| Laravel owns the DB. Direct queries skip migrations, audit trails, and authorization.                      |
| **Class-based DTOs with `class-validator`**     | Requires `experimentalDecorators` and `reflect-metadata`, fights SWC. Use Zod.                             |
| **DI container** (TSyringe, Inversify)          | Plain ES imports + Next.js conventions cover this.                                                         |
| **Repository layer** (`src/repositories/`)      | Same reason as no direct DB — there's no DB to wrap.                                                       |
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
