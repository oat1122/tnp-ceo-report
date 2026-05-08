/**
 * Thai-locale formatters for currency, numbers, and dates.
 *
 * Use these everywhere a CEO report renders numeric / temporal values —
 * keeps locale handling in one place. If you find yourself writing
 * `.toLocaleString("th-TH")` inline, move it here instead.
 */

const THAI_LOCALE = "th-TH";
const TIMEZONE = "Asia/Bangkok";

/** Format an integer or float as Thai Baht. e.g. 2_450_000 → "฿2,450,000.00" */
export function formatBaht(
  value: number,
  options: { minimumFractionDigits?: number; maximumFractionDigits?: number } = {},
): string {
  const { minimumFractionDigits = 0, maximumFractionDigits = 0 } = options;
  return new Intl.NumberFormat(THAI_LOCALE, {
    style: "currency",
    currency: "THB",
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(value);
}

/** Compact form for KPI cards. 2_450_000 → "2.45M" */
export function formatBahtCompact(value: number): string {
  return new Intl.NumberFormat(THAI_LOCALE, {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

/** Format a number with Thai grouping. 12345 → "12,345" */
export function formatNumber(value: number, fractionDigits = 0): string {
  return new Intl.NumberFormat(THAI_LOCALE, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/** Format a percent. 0.123 → "12.3%" */
export function formatPercent(value: number, fractionDigits = 1): string {
  return new Intl.NumberFormat(THAI_LOCALE, {
    style: "percent",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/**
 * Format a date in Bangkok time. Accepts ISO string or Date.
 * Default: "8 พ.ค. 2026"
 */
export function formatDate(
  input: Date | string,
  style: "short" | "medium" | "long" = "medium",
): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat(THAI_LOCALE, {
    dateStyle: style,
    timeZone: TIMEZONE,
  }).format(date);
}

/** Format date + time. e.g. "8 พ.ค. 2026 14:30" */
export function formatDateTime(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  return new Intl.DateTimeFormat(THAI_LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIMEZONE,
  }).format(date);
}

/** Month name only. e.g. "มกราคม" */
export function formatMonth(monthIndex: number): string {
  // monthIndex is 1-12 (matches Laravel/MySQL), JS Date wants 0-11.
  const date = new Date(2000, monthIndex - 1, 1);
  return new Intl.DateTimeFormat(THAI_LOCALE, { month: "long" }).format(date);
}
