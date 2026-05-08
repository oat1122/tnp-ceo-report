import { redirect } from "next/navigation";

/**
 * Root route — redirect to the dashboard home.
 *
 * The actual dashboard lives under the (dashboard) route group, which
 * provides the sidebar layout. URLs of dashboard pages are /dashboard,
 * /sales, /customers, etc.
 */
export default function RootPage() {
  redirect("/dashboard");
}
