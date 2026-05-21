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
 * Sizing: `sm:max-w-6xl` overrides shadcn's default `sm:max-w-sm` (must
 * be a same-breakpoint variant for tailwind-merge to swap). Header is
 * sticky so the title/period stays visible while the table scrolls.
 *
 * Close: Esc / overlay-click / X / browser-back all call `router.back()`,
 * popping the URL back to /notebook.
 */
export function NotebookListModal({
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
