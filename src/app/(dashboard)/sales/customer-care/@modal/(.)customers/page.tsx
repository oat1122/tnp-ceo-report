/**
 * Intercepted route — renders the customer drill-down inside a Dialog
 * when reached via soft nav from a sibling page (overview, by-period,
 * trend). Hard nav / refresh hits `customers/page.tsx` (standalone)
 * instead.
 *
 * The body reuses `CustomerListBody` so the table + pagination match
 * the standalone view exactly.
 */

import { formatDate } from "@/lib/format";

import { CustomerListBody } from "../../customers/_components/customer-list-body";
import {
  getCustomerList,
  getCustomerListCount,
} from "../../customers/_queries";
import {
  CustomerListFilterSchema,
  STATUS_LABEL,
} from "../../customers/_schemas";
import { CustomerListModal } from "../../_components/customer-list-modal";

const SOURCE_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

export default async function InterceptedCustomerListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = CustomerListFilterSchema.parse(raw);

  let rows: Awaited<ReturnType<typeof getCustomerList>> = [];
  let total = 0;
  let dbError: string | null = null;

  try {
    [rows, total] = await Promise.all([
      getCustomerList(filter),
      getCustomerListCount(filter),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  const description = `${STATUS_LABEL[filter.status]} · ${formatDate(filter.from, "medium")} — ${formatDate(filter.to, "medium")} · ${SOURCE_LABEL[filter.source] ?? filter.source}${filter.user ? ` · Sales user #${filter.user}` : ""}`;

  return (
    <CustomerListModal title="รายชื่อลูกค้า" description={description}>
      <CustomerListBody
        filter={filter}
        rows={rows}
        total={total}
        dbError={dbError}
        rawSearchParams={raw}
      />
    </CustomerListModal>
  );
}
