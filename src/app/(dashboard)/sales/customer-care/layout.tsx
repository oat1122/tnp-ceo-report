/**
 * Customer-care layout — accepts the `@modal` parallel slot in addition
 * to `children`. The slot renders alongside the page so an intercepted
 * route (`(.)customers`) can show a Dialog over whatever parent page is
 * active (overview, by-period, or trend).
 *
 * Soft navigation to `/sales/customer-care/customers?...` activates the
 * intercept; hard nav / refresh hits the standalone page instead.
 */

export default function CustomerCareLayout({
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
