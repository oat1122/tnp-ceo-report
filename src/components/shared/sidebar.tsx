/**
 * Dashboard sidebar — server component (no interactivity yet).
 *
 * Active-link styling will be added later via a small client island
 * (e.g. SidebarLink with `usePathname`). Keep this file server-only
 * for now per .claude/rules/server-first.md.
 */

import Link from "next/link";

const navItems: Array<{ href: string; label: string }> = [
  { href: "/dashboard", label: "Dashboard" },
  // Phase 1 will add:
  // { href: "/sales", label: "Sales" },
  // { href: "/customers", label: "Customers" },
  // { href: "/production", label: "Production" },
];

export function Sidebar() {
  return (
    <aside className="flex w-60 shrink-0 flex-col gap-1 border-r border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="px-2 pb-4 pt-2">
        <span className="text-lg font-semibold tracking-tight">
          TNP CEO Report
        </span>
      </div>

      <nav className="flex flex-col gap-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-md px-3 py-2 text-sm text-zinc-700 transition-colors hover:bg-zinc-200 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
