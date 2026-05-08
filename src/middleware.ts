/**
 * Auth gate — runs before every request.
 *
 * Flow:
 *   1. Public paths (/login) → allow.
 *   2. No token cookie → redirect to /login?from=<path>.
 *   3. Verify token with Laravel `/auth/me` (cached 60s).
 *   4. Verify failed (401) → redirect to /login.
 *   5. Verify network-failed in dev → log + allow (so dev isn't blocked
 *      when Laravel is down). In prod, treat as auth failure.
 *
 * See .claude/rules/auth.md for the rules.
 * See .claude/rules/nextjs-16-conventions.md for async APIs.
 */

import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login"];
const COOKIE = process.env.NEXT_PUBLIC_AUTH_COOKIE ?? "authToken";
const LARAVEL_API_URL =
  process.env.LARAVEL_API_URL ?? "http://localhost:8000/api/v1";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Allow public paths through.
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // 2. No token → redirect to login.
  const token = req.cookies.get(COOKIE)?.value;
  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  // 3. Verify with Laravel. Cache by Next.js fetch deduper (60s).
  try {
    const res = await fetch(`${LARAVEL_API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      // 4. Token invalid (401) → bounce to login.
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("from", pathname);
      return NextResponse.redirect(url);
    }
  } catch (err) {
    // 5. Laravel unreachable. In prod that's a hard failure; in dev
    //    let the page render so we can debug instead of bouncing.
    if (process.env.NODE_ENV === "production") {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }
    // eslint-disable-next-line no-console
    console.warn(
      "[middleware] auth verify failed (Laravel unreachable):",
      err instanceof Error ? err.message : err,
    );
  }

  return NextResponse.next();
}

/**
 * Matcher: run middleware on everything except Next internals + favicon.
 * Static assets are served directly without auth.
 */
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/data|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
