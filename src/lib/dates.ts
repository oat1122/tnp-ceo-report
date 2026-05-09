/**
 * Date helpers — shared across filter schemas and period builders.
 *
 * Bangkok-time aware via `bkkNow()` (no TZ library; we shift the
 * underlying Date by +7h then use `getUTC*` to read Bangkok parts).
 *
 * `startOfDay` / `endOfDay` operate on local-time Date instances —
 * critical for filter schemas that receive `z.coerce.date()` outputs.
 * `z.coerce.date()` on a "YYYY-MM-DD" string parses as UTC midnight,
 * which in Bangkok local TZ is 07:00 of that day. Without
 * `startOfDay`/`endOfDay`, filter ranges from a date picker collapse to
 * a single instant and miss most rows.
 */

/** Returns a new Date set to 00:00:00.000 local time. */
export function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

/** Returns a new Date set to 23:59:59.999 local time. */
export function endOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(23, 59, 59, 999);
  return r;
}

/**
 * Date in Asia/Bangkok (UTC+7) — read with `getUTC*` to get Bangkok
 * Y/M/D regardless of where the JS process runs.
 */
export function bkkNow(): Date {
  const now = new Date();
  return new Date(now.getTime() + 7 * 60 * 60 * 1000);
}

/** Format a (UTC-shifted) Date as `YYYY-MM-DD`. Pair with `bkkNow()`. */
export function toIsoDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "YYYY-MM-DD" of today in Bangkok. */
export function todayIso(): string {
  return toIsoDate(bkkNow());
}

/**
 * Convert a "YYYY-MM-DD" ISO date string to a Date at LOCAL midnight.
 *
 * Why this exists: comparing a DATE column against a `Date` via mysql2,
 * the driver formats the Date using the JS process local timezone. So
 * `new Date("2026-05-08")` (UTC midnight) becomes "2026-05-08 07:00:00"
 * in Bangkok local format, which fails to match a DATE column row that
 * MySQL implicitly casts to "2026-05-08 00:00:00". Passing a Date built
 * with `T00:00:00` (no Z, no offset) produces local midnight, which
 * mysql2 formats as "YYYY-MM-DD 00:00:00" — matches DATE columns.
 *
 * Use this for any Drizzle filter on a `date()` column when the
 * input is a YYYY-MM-DD string.
 */
export function isoToLocalDate(iso: string): Date {
  return new Date(`${iso}T00:00:00`);
}
