"use client";

import { useRouter } from "next/navigation";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Client island that wraps server-rendered children in a shadcn Dialog.
 *
 * Sizing:
 *   - `w-[95vw]` — fill almost the whole viewport width on small screens
 *   - `sm:max-w-6xl` — explicitly override shadcn's default `sm:max-w-sm`.
 *     tailwind-merge only resolves classes within the SAME breakpoint
 *     scope; a non-responsive `max-w-6xl` is silently dominated by the
 *     responsive `sm:max-w-sm` at >=640px, which is why prior attempts
 *     looked tiny on desktop.
 *   - Internal layout is `flex flex-col` so the header stays put while
 *     the body scrolls.
 *
 * Close behavior:
 *   - Esc / overlay-click / X / browser-back all call `router.back()`,
 *     popping the URL back to whichever page triggered the intercept.
 */
export function CustomerListModal({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <Dialog
      defaultOpen
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
    >
      <DialogContent className="flex w-[95vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-6xl max-h-[90vh]">
        <DialogHeader className="sticky top-0 z-10 border-b border-border bg-popover px-6 pt-5 pb-4">
          <DialogTitle className="text-lg font-semibold pr-8">
            {title}
          </DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="flex-1 overflow-auto px-6 py-4">
          <div className="flex flex-col gap-4">{children}</div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
