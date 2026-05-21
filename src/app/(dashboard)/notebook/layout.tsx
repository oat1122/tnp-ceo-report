/**
 * Notebook layout — accepts the `@modal` parallel slot in addition to
 * `children`. The slot lets an intercepted `(.)list` route render its
 * content inside a Dialog over the parent /notebook page.
 *
 * Soft nav to `/notebook/list?...` activates the intercept; hard nav /
 * refresh hits `list/page.tsx` (standalone) instead.
 */

export default function NotebookLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
