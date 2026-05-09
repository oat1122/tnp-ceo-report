/**
 * Customer drill-down — `/sales/customer-care/customers` (standalone).
 *
 * Reachable by direct URL, refresh, or hard nav. Soft nav from a parent
 * page intercepts to render this view inside a Dialog instead — see
 * `../@modal/(.)customers/page.tsx`. Both code paths reuse
 * `CustomerListBody` for the table + pagination.
 */

import Link from "next/link";

import { formatDate } from "@/lib/format";

import { CustomerListBody } from "./_components/customer-list-body";
import { getCustomerList, getCustomerListCount } from "./_queries";
import { CustomerListFilterSchema, STATUS_LABEL } from "./_schemas";

const SOURCE_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

export default async function CustomerListPage({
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

  // Back link to overview keeps the date+source filters
  const backParams = new URLSearchParams();
  if (raw.from) backParams.set("from", raw.from);
  if (raw.to) backParams.set("to", raw.to);
  if (raw.source) backParams.set("source", raw.source);
  const backHref = `/sales/customer-care${
    backParams.toString() ? `?${backParams.toString()}` : ""
  }`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">
            <Link href={backHref} className="underline-offset-2 hover:underline">
              ← การดูแลลูกค้า
            </Link>
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            รายชื่อลูกค้า
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            สถานะ:{" "}
            <span className="font-medium">{STATUS_LABEL[filter.status]}</span>{" "}
            · ช่วง: {formatDate(filter.from, "medium")} —{" "}
            {formatDate(filter.to, "medium")} · Source:{" "}
            {SOURCE_LABEL[filter.source] ?? filter.source}
            {filter.user ? ` · Sales user #${filter.user}` : null}
          </p>
        </div>
      </div>

      <CustomerListBody
        filter={filter}
        rows={rows}
        total={total}
        dbError={dbError}
        rawSearchParams={raw}
      />
    </div>
  );
}
