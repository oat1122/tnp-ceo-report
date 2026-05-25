import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Validate that a `?from=` redirect target is a safe, same-origin
 * relative path. Reject absolute URLs, protocol-relative URLs, and
 * Windows path tricks that could become open-redirect vectors.
 *
 * See .claude/rules/security.md section 2.
 */
export function isSafeReturnPath(from: string | undefined): from is string {
  if (!from) return false;
  if (!from.startsWith("/")) return false;
  if (from.startsWith("//")) return false;
  if (from.startsWith("/\\")) return false;
  return true;
}
