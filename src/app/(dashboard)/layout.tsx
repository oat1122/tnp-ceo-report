/**
 * Dashboard layout — wraps every page in the (dashboard) route group
 * with sidebar + main content area.
 *
 * Server component. Don't add `"use client"` here — see
 * .claude/rules/server-first.md (sidebar is server-rendered; if a
 * specific link needs `usePathname` for active styling, push that into
 * a small client child).
 */

import { Sidebar } from "@/components/shared/sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-7xl p-6 md:p-8">{children}</div>
      </main>
    </div>
  );
}
