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
 * - `defaultOpen` opens automatically when the intercepted route is
 *   activated (the dialog is mounted inside the `@modal` slot).
 * - Closing (Esc / overlay-click / X button) calls `router.back()` so
 *   the URL pops back to the parent page that triggered the intercept.
 *   Browser back also works because the intercept added a history entry.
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
      <DialogContent className="max-h-[85vh] max-w-4xl overflow-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="flex flex-col gap-4">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
