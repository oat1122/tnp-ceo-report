/**
 * Dashboard home — Phase 0 placeholder.
 *
 * Server component. Phase 1 will replace this content with real KPI
 * cards + summary charts pulled from Laravel via lib/laravel.ts.
 *
 * URL: /dashboard
 */

import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";

export default async function DashboardHomePage() {
  // Demo: pull current user from Laravel /auth/me. Wrapped in try so the
  // page renders even if Laravel is unreachable in dev.
  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
  } catch {
    user = null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {formatDate(new Date(), "long")}
        </p>
      </div>

      <div className="rounded-lg border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-medium">ยินดีต้อนรับ</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {user
            ? `เข้าสู่ระบบในชื่อ: ${user.username ?? user.email ?? user.user_id}`
            : "ยังไม่ได้ verify auth กับ Laravel — middleware จะ redirect ไป /login เมื่อ Laravel กลับมา online"}
        </p>
      </div>

      <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/40">
        <strong className="block font-medium text-zinc-700 dark:text-zinc-300">
          Phase 0 placeholder
        </strong>
        Phase 1 จะแทนที่ด้วย KPI cards + charts จริงจาก Laravel API. ดู{" "}
        <code>roadmap.md</code> สำหรับรายละเอียด
      </div>
    </div>
  );
}
