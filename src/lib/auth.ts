/**
 * Auth helpers for Server Components and Server Actions.
 *
 * Token comes from a cookie (read via `cookies()` from `next/headers`).
 * This service NEVER reads localStorage — that doesn't exist on the
 * server. See .claude/rules/auth.md.
 */

import { cookies } from "next/headers";
import { env } from "./env";
import { fetchLaravelData, LaravelError } from "./laravel";

export type CurrentUser = {
  user_id: number | string;
  username?: string;
  email?: string;
  role?: string;
  // …other fields from Laravel `/auth/me`. Extend as needed.
};

const DEV_USER: CurrentUser = {
  user_id: 0,
  username: "dev",
  email: "dev@localhost",
  role: "admin",
};

/**
 * Read the Sanctum token from cookies. Returns `undefined` when missing.
 * Caller decides whether to redirect / throw.
 */
export async function getAuthToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(env.AUTH_COOKIE)?.value;
}

/**
 * Get the current user via Laravel `/auth/me`. Cached for 60 seconds —
 * same token re-verified within 60s reuses the result.
 *
 * Returns `null` when the token is missing or invalid. Throws on
 * unexpected errors (5xx, network, etc.) — let the page boundary
 * decide whether to redirect or show an error UI.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (process.env.NODE_ENV !== "production" && process.env.DEV_BYPASS_AUTH === "true") {
    return DEV_USER;
  }

  const token = await getAuthToken();
  if (!token) return null;

  try {
    return await fetchLaravelData<CurrentUser>("/auth/me", {
      token,
      revalidate: 60,
    });
  } catch (err) {
    if (err instanceof LaravelError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

/**
 * Helper for Server Actions / Server Components that REQUIRE auth.
 * Throws if no token is present. The caller should let it bubble to
 * `error.tsx` or the middleware redirect.
 */
export async function requireAuthToken(): Promise<string> {
  if (process.env.NODE_ENV !== "production" && process.env.DEV_BYPASS_AUTH === "true") {
    return "dev-bypass-token";
  }

  const token = await getAuthToken();
  if (!token) {
    throw new LaravelError(401, { success: false, message: "no token" });
  }
  return token;
}
