/**
 * Login placeholder.
 *
 * This service does NOT issue tokens — Laravel does. See
 * .claude/rules/auth.md ("No login form UI in this service").
 *
 * Phase 0: this page just tells the user where to log in. Once the
 * cookie domain is shared with tnp-frontend (production `.tnp.com`),
 * remove this page entirely and let middleware redirect to tnp-frontend's
 * /login. In dev, manually set the `authToken` cookie via DevTools to
 * test middleware behavior.
 */

import { Suspense } from "react";

import { env } from "@/lib/env";

function LoginNotice({ from }: { from?: string }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-2xl font-semibold">เข้าสู่ระบบ TNP</h1>

      <p className="text-zinc-600 dark:text-zinc-400">
        บริการนี้ใช้บัญชีเดียวกับ TNP. โปรดเข้าสู่ระบบที่หน้าหลักก่อน
      </p>

      <div className="flex flex-col gap-2 text-sm">
        <a
          href={`${env.TNP_FRONTEND_URL}/login`}
          className="rounded-md bg-zinc-900 px-6 py-2 font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          ไปที่หน้า Login (tnp-frontend)
        </a>
        {from ? (
          <span className="text-xs text-zinc-500">
            หลัง login เสร็จกลับมาที่: <code>{from}</code>
          </span>
        ) : null}
      </div>

      <details className="mt-4 w-full rounded-md border border-zinc-200 bg-zinc-50 p-4 text-left text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        <summary className="cursor-pointer font-medium">
          สำหรับ dev — set token ด้วยมือ
        </summary>
        <p className="mt-2 leading-relaxed">
          เปิด DevTools → Application → Cookies → เลือก{" "}
          <code>localhost:3001</code> → เพิ่ม cookie ชื่อ{" "}
          <code>authToken</code> ค่าเป็น Sanctum token จริงจาก Laravel
          แล้วกด refresh
        </p>
      </details>
    </div>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  return (
    <Suspense fallback={null}>
      <LoginNotice from={from} />
    </Suspense>
  );
}
