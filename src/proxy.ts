/**
 * Auth gate — runs before every request.
 *
 * Replaces the deprecated `middleware.ts` convention in Next.js 16.
 * Same Edge runtime, same matcher behavior; only the file name and
 * the exported function name changed.
 *
 * Flow:
 *   1. Public paths (/login) → allow.
 *   2. No token cookie → redirect to /login?from=<path>.
 *   3. Verify token with Laravel `/auth/me` (cached 60s).
 *   4. Verify failed (401) → redirect to /login.
 *   5. Role not in ALLOWED_ROLES → redirect to /login?error=forbidden.
 *      (User is authenticated but lacks permission to view this app.)
 *   6. Verify network-failed in dev → log + allow (so dev isn't blocked
 *      when Laravel is down). In prod, treat as auth failure.
 *
 * See .claude/rules/auth.md for the rules.
 * See .claude/rules/nextjs-16-conventions.md for async APIs.
 */

import { NextResponse, type NextRequest } from "next/server";

/**
 * Paths exempt from cookie auth. Other auth (Bearer tokens, signed
 * webhooks, etc.) is the route's own responsibility.
 *
 * - `/login` — public page
 * - `/api/cron/*` — cron Route Handlers; each validates its own
 *   `Authorization: Bearer <CRON_SECRET>` header.
 */
const PUBLIC_PATHS = ["/login", "/api/cron/"];

// Read env directly (not via lib/env.ts) because the proxy runs in
// Edge runtime where Node-only modules imported by env.ts may not
// be available. Keep fallback values aligned with env.ts.
const COOKIE = process.env.NEXT_PUBLIC_AUTH_COOKIE ?? "authToken";
const LARAVEL_API_URL =
  process.env.LARAVEL_API_URL ?? "http://localhost:8000/api/v1";

/**
 * Roles allowed to view this CEO dashboard. Anything else (telesale,
 * sale, etc.) gets bounced to /login?error=forbidden — even with a
 * valid Sanctum token. Matches `KpiController::canAccessKpi()` in
 * tnp-backend. Update this list if Laravel adds new executive-level roles.
 */
const ALLOWED_ROLES = ["ceo", "admin", "manager"] as const;

function redirectToLogin(
  req: NextRequest,
  reason: "no-token" | "invalid-token" | "forbidden",
) {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  if (reason === "forbidden") {
    url.searchParams.set("error", "forbidden");
  } else {
    url.searchParams.set("from", req.nextUrl.pathname);
  }
  return NextResponse.redirect(url);
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Allow public paths through.
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Dev bypass: skip auth entirely so dev isn't blocked by cookie
  // sharing issues across localhost ports. NEVER applies in prod.
  if (process.env.NODE_ENV !== "production" && process.env.DEV_BYPASS_AUTH === "true") {
    return NextResponse.next();
  }

  // 2. No token → redirect to login.
  const token = req.cookies.get(COOKIE)?.value;
  if (!token) {
    return redirectToLogin(req, "no-token");
  }

  // 3. Verify with Laravel. Cache by Next.js fetch deduper (60s).
  try {
    const res = await fetch(`${LARAVEL_API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      // 4. Token invalid (401) → bounce to login.
      return redirectToLogin(req, "invalid-token");
    }

    // 5. Role check. /auth/me returns { success, data: { role, ... } }.
    //    Defensive: missing/unknown role → treat as forbidden.
    const body = (await res.json().catch(() => null)) as
      | { data?: { role?: string } }
      | null;
    const role = body?.data?.role?.toLowerCase();

    if (!role || !ALLOWED_ROLES.includes(role as (typeof ALLOWED_ROLES)[number])) {
      return redirectToLogin(req, "forbidden");
    }
  } catch (err) {
    // 6. Laravel unreachable. In prod that's a hard failure; in dev
    //    let the page render so we can debug instead of bouncing.
    if (process.env.NODE_ENV === "production") {
      return redirectToLogin(req, "invalid-token");
    }
    // eslint-disable-next-line no-console
    console.warn(
      "[proxy] auth verify failed (Laravel unreachable):",
      err instanceof Error ? err.message : err,
    );
  }

  return NextResponse.next();
}

/**
 * Matcher: run on everything except Next internals + favicon.
 * Static assets are served directly without auth.
 */
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/data|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
