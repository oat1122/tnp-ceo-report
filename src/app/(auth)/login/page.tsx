/**
 * Login placeholder.
 *
 * This service does NOT issue tokens — Laravel does. See
 * .claude/rules/auth.md ("No login form UI in this service").
 *
 * Phase 0: this page tells the user where to log in. Once the
 * cookie domain is shared with tnp-frontend (production `.tnp.com`),
 * remove this page entirely and let middleware redirect to tnp-frontend's
 * /login. In dev, manually set the `authToken` cookie via DevTools to
 * test middleware behavior.
 *
 * Two display modes:
 *   - Default: prompt to log in at tnp-frontend.
 *   - ?error=forbidden: user is logged in but lacks ceo/admin role.
 *     Different copy — re-logging in won't help; they need a role grant.
 */

import { Suspense } from "react";

import { env } from "@/lib/env";

function LoginNotice({ from }: { from?: string }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-2xl font-semibold">เข้าสู่ระบบ TNP</h1>

      <p className="text-muted-foreground">
        บริการนี้ใช้บัญชีเดียวกับ TNP. โปรดเข้าสู่ระบบที่หน้าหลักก่อน
      </p>

      <div className="flex flex-col gap-2 text-sm">
        <a
          href={`${env.TNP_FRONTEND_URL}/login`}
          className="rounded-md bg-foreground px-6 py-2 font-medium text-background hover:bg-foreground/90"
        >
          ไปที่หน้า Login (tnp-frontend)
        </a>
        {/* `from` is display-only here. If it's ever used for navigation
            (router.push / redirect), validate with isSafeReturnPath()
            first — see security.md section 2. */}
        {from ? (
          <span className="text-xs text-muted-foreground">
            หลัง login เสร็จกลับมาที่: <code>{from}</code>
          </span>
        ) : null}
      </div>

      <details className="mt-4 w-full rounded-md border border-border bg-muted p-4 text-left text-xs text-muted-foreground">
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

function ForbiddenNotice() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
        </svg>
      </div>

      <h1 className="text-2xl font-semibold">ไม่มีสิทธิ์เข้าใช้งาน</h1>

      <p className="text-muted-foreground">
        บัญชีนี้ login สำเร็จแล้ว แต่ไม่ได้รับสิทธิ์ดู CEO Report
        <br />
        ระบบนี้เปิดให้เฉพาะ role <strong>ceo</strong>,{" "}
        <strong>admin</strong> และ <strong>manager</strong> เท่านั้น
      </p>

      <p className="text-sm text-muted-foreground">
        ติดต่อผู้ดูแลระบบเพื่อขอเปลี่ยน role
        หรือ login ด้วยบัญชีอื่นที่มีสิทธิ์
      </p>

      <a
        href={`${env.TNP_FRONTEND_URL}/login`}
        className="rounded-md border border-border px-6 py-2 text-sm font-medium text-foreground hover:bg-accent"
      >
        Login ด้วยบัญชีอื่น
      </a>
    </div>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; error?: string }>;
}) {
  const { from, error } = await searchParams;

  return (
    <Suspense fallback={null}>
      {error === "forbidden" ? (
        <ForbiddenNotice />
      ) : (
        <LoginNotice from={from} />
      )}
    </Suspense>
  );
}
