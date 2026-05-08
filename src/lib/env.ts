/**
 * Validated environment access.
 *
 * Read each env var ONCE at module load. Throw loudly on boot for
 * production-required secrets that are missing — better to fail fast
 * than silently degrade. See .claude/rules/env-and-secrets.md.
 */

const isProd = process.env.NODE_ENV === "production";

function required(name: string, value: string | undefined): string {
  if (!value) {
    if (isProd) {
      throw new Error(`Missing required env var: ${name}`);
    }
    // In dev, fall back is allowed for some vars — caller decides default.
    return "";
  }
  return value;
}

export const env = {
  /** Server-only Laravel API base URL */
  LARAVEL_API_URL:
    process.env.LARAVEL_API_URL ?? "http://localhost:8000/api/v1",

  /** Auth cookie name (public — readable in browser via document.cookie) */
  AUTH_COOKIE: process.env.NEXT_PUBLIC_AUTH_COOKIE ?? "authToken",

  /** Sibling app (tnp-frontend) base URL — used for the login redirect link
   * shown when the user lands here without an auth cookie. Public because
   * it's rendered as an <a href> in the login notice page. */
  TNP_FRONTEND_URL:
    process.env.NEXT_PUBLIC_TNP_FRONTEND_URL ?? "http://localhost:5173",

  /** MySQL connection URL for the Drizzle read-only client.
   * Format: mysql://<user>:<pass>@<host>:<port>/<database>
   * The user MUST have only SELECT privileges (see db-access.md).
   * Do NOT connect with the Laravel root user. */
  DATABASE_URL: process.env.DATABASE_URL ?? "",

  /** Optional — set when this service starts consuming notifications */
  SOCKET_TOKEN_SECRET: process.env.SOCKET_TOKEN_SECRET,
  SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL,

  /** Runtime mode */
  NODE_ENV: process.env.NODE_ENV ?? "development",
  IS_PROD: isProd,
} as const;

// Boot-time validation for production-required secrets.
if (isProd) {
  required("LARAVEL_API_URL", process.env.LARAVEL_API_URL);
  required("DATABASE_URL", process.env.DATABASE_URL);
  // Uncomment when notification socket consumption is wired up:
  // required("SOCKET_TOKEN_SECRET", process.env.SOCKET_TOKEN_SECRET);
}
