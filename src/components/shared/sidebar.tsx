/**
 * Dashboard sidebar — server component (theme toggle is a client leaf).
 *
 * Uses shadcn `--sidebar-*` tokens so it follows the brand palette in
 * both light and dark mode. Active-link styling will be added later via
 * a small client island (e.g. SidebarLink with `usePathname`).
 */

import Link from "next/link";

import { ThemeToggle } from "./theme-toggle";

type NavItem = {
  href: string;
  label: string;
  children?: Array<{ href: string; label: string }>;
};

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  {
    href: "/sales",
    label: "Sales",
    children: [
      { href: "/sales/customer-care", label: "การดูแลลูกค้า (Recall)" },
      { href: "/sales/compare", label: "กราฟเปรียบเทียบ" },
      { href: "/sales/customer-care/trend", label: "Recall Trend" },
    ],
  },
  { href: "/notebook", label: "Notebook" },
  { href: "/pricing", label: "Pricing" },
  // Phase 1 will add:
  // { href: "/customers", label: "Customers" },
  // { href: "/production", label: "Production" },
];

const itemClass =
  "rounded-md px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";
const childItemClass =
  "rounded-md px-3 py-1.5 text-sm text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

export function Sidebar() {
  return (
    <aside className="flex w-60 shrink-0 flex-col gap-1 border-r border-sidebar-border bg-sidebar p-4 text-sidebar-foreground">
      <div className="px-2 pb-4 pt-2">
        <span className="text-lg font-semibold tracking-tight text-sidebar-primary">
          TNP CEO Report
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-1">
        {navItems.map((item) => (
          <div key={item.href} className="flex flex-col gap-0.5">
            <Link href={item.href} className={itemClass}>
              {item.label}
            </Link>
            {item.children?.length ? (
              <div className="ml-3 flex flex-col gap-0.5 border-l border-sidebar-border pl-2">
                {item.children.map((child) => (
                  <Link
                    key={child.href}
                    href={child.href}
                    className={childItemClass}
                  >
                    {child.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </nav>

      <div className="pt-4">
        <ThemeToggle />
      </div>
    </aside>
  );
}
