/**
 * Laravel API client — the single point of HTTP egress in this service.
 *
 * Every server- and client-side data fetch goes through `fetchLaravel`.
 * No raw `fetch()` to a Laravel URL anywhere else. See
 * .claude/rules/laravel-api-client.md for the full rules.
 */

import { env } from "./env";

/** Standard error class — caller pattern-matches on `.status`. */
export class LaravelError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(`Laravel API ${status}`);
  }
}

export type LaravelResponse<T> = {
  success: true;
  data: T;
  message?: string;
};

export type LaravelErrorBody = {
  success: false;
  message?: string;
  errors?: Record<string, string[]>;
};

type FetchOptions = RequestInit & {
  /**
   * Sanctum bearer token. Caller must pass explicitly — the wrapper does
   * NOT auto-pull from cookies. Server Components read the cookie with
   * `cookies()` and pass it. Client Components don't call this directly.
   */
  token?: string;

  /**
   * Next.js cache. `false` to disable (use for mutations).
   * Defaults to 300 seconds — see cache strategy table in
   * .claude/rules/laravel-api-client.md.
   */
  revalidate?: number | false;
};

/**
 * Fetch a Laravel endpoint. Throws `LaravelError` on any non-2xx response.
 *
 * @example
 * const cookieStore = await cookies();
 * const token = cookieStore.get("authToken")?.value;
 * const res = await fetchLaravel<LaravelResponse<SalesSummary>>(
 *   "/reports/sales-summary?year=2026",
 *   { token }
 * );
 * return res.data;
 */
export async function fetchLaravel<T = unknown>(
  path: string,
  options: FetchOptions = {},
): Promise<T> {
  const { token, revalidate = 300, headers, ...init } = options;

  const res = await fetch(`${env.LARAVEL_API_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    next: revalidate === false ? undefined : { revalidate },
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as LaravelErrorBody | null;
    throw new LaravelError(res.status, body);
  }

  return res.json() as Promise<T>;
}

/**
 * Convenience: fetch and unwrap `{ success, data }`.
 *
 * Most Laravel responses follow `{ success: true, data: T }`. Use this
 * when you only care about `data`.
 */
export async function fetchLaravelData<T>(
  path: string,
  options: FetchOptions = {},
): Promise<T> {
  const res = await fetchLaravel<LaravelResponse<T>>(path, options);
  return res.data;
}
