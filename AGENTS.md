<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# tnp-ceo-report — AI entry point

This is the AI-readable index. Both Claude Code (via `@AGENTS.md` in
`CLAUDE.md`) and other AI tools (Cursor etc.) read this file first.

For long-form rationale see [`ARCHITECTURE.md`](ARCHITECTURE.md).
For installation steps see [`setup.md`](setup.md).

## Project in one paragraph

`tnp-ceo-report` is a CEO-only dashboard for TNP (Thai custom apparel
manufacturing). It reads aggregated data directly from the Laravel
MySQL database via **Drizzle ORM (read-only)** and renders Server
Components. Auth is delegated to Laravel Sanctum via shared cookie.
Mutations (rare) go through Laravel API. Stack: **Next.js 16 +
React 19 + Tailwind v4 + shadcn/ui + Drizzle + mysql2**.

Solo dev. CEO scans, doesn't read — keep numbers big and few.

## Three load-bearing decisions

1. **Migrations live ONLY in Laravel.** This service hand-writes the
   Drizzle schema (`drizzle-kit pull` hangs on this MySQL). Never run
   `push`/`generate`/`migrate` from here. See
   [`db-access.md`](.claude/rules/db-access.md).

2. **Reports' business logic lives in TypeScript HERE, not in Laravel
   endpoints.** Drizzle queries + TS aggregation in `_queries.ts` is
   the answer; do NOT add `GET /api/v1/reports/<thing>` to Laravel.
   See [`laravel-api-client.md`](.claude/rules/laravel-api-client.md)
   "When NOT to add a Laravel endpoint".

3. **Server Components by default.** `"use client"` belongs on small
   leaves (charts, dropdowns), never on `layout.tsx` or `page.tsx`.
   See [`server-first.md`](.claude/rules/server-first.md).

## Mandatory reads before writing code

| If the task touches… | Read first |
| --- | --- |
| A new route / page | [`module-structure.md`](.claude/rules/module-structure.md), [`server-first.md`](.claude/rules/server-first.md) |
| A Drizzle query | [`db-access.md`](.claude/rules/db-access.md), `lib/db/schema/<table>.ts` |
| A Server Action / write | [`laravel-api-client.md`](.claude/rules/laravel-api-client.md) |
| Auth / login / cookies | [`auth.md`](.claude/rules/auth.md), [`security.md`](.claude/rules/security.md) |
| Env vars / secrets | [`env-and-secrets.md`](.claude/rules/env-and-secrets.md) |
| Anything Next.js-specific | [`nextjs-16-conventions.md`](.claude/rules/nextjs-16-conventions.md) + `node_modules/next/dist/docs/` |
| A new dependency | [`stack.md`](.claude/rules/stack.md) (forbidden list) |
| UI / shadcn / theme | [`theming-and-ui.md`](.claude/rules/theming-and-ui.md) |
| Anything before production | [`security.md`](.claude/rules/security.md) (known gaps) |

## Project rules — `.claude/rules/`

Passive guards. Read the relevant one before non-trivial changes.

| Rule | When to read |
| --- | --- |
| [`auth.md`](.claude/rules/auth.md) | Anything touching token, cookie, login flow |
| [`db-access.md`](.claude/rules/db-access.md) | Any Drizzle query, especially active-row filters |
| [`env-and-secrets.md`](.claude/rules/env-and-secrets.md) | New env var; `NEXT_PUBLIC_` boundary |
| [`laravel-api-client.md`](.claude/rules/laravel-api-client.md) | Any `fetchLaravel(...)`; mutations |
| [`module-structure.md`](.claude/rules/module-structure.md) | New folder; co-location patterns |
| [`nextjs-16-conventions.md`](.claude/rules/nextjs-16-conventions.md) | `cookies()`/`headers()`/`searchParams` (all async); Tailwind v4 |
| [`security.md`](.claude/rules/security.md) | Pre-deploy; role gate; PII; headers |
| [`server-first.md`](.claude/rules/server-first.md) | Whenever you reach for `"use client"` |
| [`stack.md`](.claude/rules/stack.md) | Adding a library; avoiding forbidden ones |
| [`theming-and-ui.md`](.claude/rules/theming-and-ui.md) | shadcn primitives, theme tokens |

## Skills — `.claude/skills/`

Reusable workflows. Trigger on intent, not file paths.

- [`analyze-report-data`](.claude/skills/analyze-report-data/SKILL.md) —
  framework: vague ask → blueprint (metric, time window, slices,
  layout). Run BEFORE `add-report`.
- [`add-report`](.claude/skills/add-report/SKILL.md) — scaffold
  `app/(dashboard)/<name>/` with page + `_queries.ts` + `_schemas.ts`
  + `_components/` + sidebar nav.
- [`add-table-to-schema`](.claude/skills/add-table-to-schema/SKILL.md) —
  hand-write a Drizzle schema file from a Laravel migration.
- [`build-recharts-chart`](.claude/skills/build-recharts-chart/SKILL.md) —
  Recharts client island with shadcn `ChartContainer`, theme tokens,
  Thai locale formatters.
- [`sync-with-laravel-migration`](.claude/skills/sync-with-laravel-migration/SKILL.md) —
  re-sync schema after Laravel ALTERs a mapped table.

Workflow chain for a new report: `analyze-report-data` → maybe
`add-table-to-schema` → `add-report` → `build-recharts-chart`.

## Sub-agents — `.claude/agents/`

Read-only research / role specialists. Spawn standalone or as
[teammates](https://code.claude.com/docs/en/agent-teams) in agent
team mode.

**Role agents** (work in coordination):

- [`pm`](.claude/agents/pm.md) — spec writer / scope owner. No code.
- [`qa`](.claude/agents/qa.md) — code review + test plan.
  Read + Bash (typecheck).
- [`programmer`](.claude/agents/programmer.md) — implementation,
  using skills + following rules. Full edit access.

**Specialists** (single-purpose audits):

- [`schema-drift-detector`](.claude/agents/schema-drift-detector.md) —
  Drizzle vs Laravel migration drift.
- [`report-data-tracer`](.claude/agents/report-data-tracer.md) —
  trace a number end-to-end (page → query → schema → migration).
- [`security-auditor`](.claude/agents/security-auditor.md) —
  full sweep against `security.md` 11 sections + known-gap status.

## Current phase

**Phase 0 — Foundation (in progress).** Drizzle smoke test on
`/dashboard` works. Phase 1 = first real report (sales).
Detailed plan TBD — capture in `doc/sales-report-plan.md` as it
emerges, or create `roadmap.md` if Phase tracking grows.

## Known gaps (high-priority before production)

These are documented in [`security.md`](.claude/rules/security.md)
but worth flagging here because they will block deploy:

- **Section 1: Middleware role gate** — currently only verifies
  token presence; non-`admin`/`manager` users can reach `/dashboard`.
- **Section 5: Production HTTP headers** — `next.config.ts` has no
  `headers()` block.
- **`?from=` redirect not yet implemented** — when added (Phase 1),
  apply `isSafeReturnPath()` to prevent open redirects.

Run `security-auditor` agent before any prod deploy.

## Quick conventions

- Files: `kebab-case.tsx`. Underscore-prefixed folders / files
  (`_queries.ts`, `_components/`) are private to a route per
  Next.js App Router conventions.
- Imports: `@/...` resolves to `src/...` (see `tsconfig.json`).
- Tailwind v4: NO `tailwind.config.js`; theme tokens live in
  `src/app/globals.css` `@theme` block.
- Dates: `lib/format.ts` formatters use `Asia/Bangkok` timezone.
- Numbers: `count()` / `sum()` from Drizzle return STRING
  (MySQL BIGINT) — always `Number(v)` cast before arithmetic.
- Cookie domain in prod = `.tnp.com` (set by Laravel session config).

## When in doubt

1. Search `.claude/rules/` for the topic.
2. Check `.claude/skills/` for a workflow.
3. Spawn an agent if the answer needs cross-file research.
4. As a LAST resort, read `node_modules/next/dist/docs/` for
   Next.js 16-specific behavior.
