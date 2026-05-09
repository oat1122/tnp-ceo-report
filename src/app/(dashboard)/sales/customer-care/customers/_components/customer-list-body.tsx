/**
 * Server component — the inner content of the customer drill-down view.
 *
 * Reused by:
 *   - customers/page.tsx              — standalone full-page route
 *   - @modal/(.)customers/page.tsx    — intercepted modal version
 *
 * Renders: dbError box (if any) + Card with table + URL-driven pagination.
 * Page chrome (h1 / back-link / DialogTitle) is supplied by the caller.
 */

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatNumber } from "@/lib/format";

import type { CustomerListRow } from "../_queries";
import type { CustomerListFilter } from "../_schemas";

const SOURCE_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

function buildPageHref(
  base: Record<string, string | number | undefined>,
  page: number,
  pathname: string,
): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(base)) {
    if (v !== undefined && v !== "") params.set(k, String(v));
  }
  params.set("page", String(page));
  return `${pathname}?${params.toString()}`;
}

export function CustomerListBody({
  filter,
  rows,
  total,
  dbError,
  rawSearchParams,
  /**
   * Where pagination Links should point. Use the standalone path so that
   * soft-nav from inside the modal re-triggers the intercept and updates
   * the URL consistently.
   */
  pathname = "/sales/customer-care/customers",
}: {
  filter: CustomerListFilter;
  rows: CustomerListRow[];
  total: number;
  dbError: string | null;
  rawSearchParams: Record<string, string | undefined>;
  pathname?: string;
}) {
  const lastPage = Math.max(1, Math.ceil(total / filter.pageSize));
  const start = total === 0 ? 0 : (filter.page - 1) * filter.pageSize + 1;
  const end = Math.min(total, filter.page * filter.pageSize);

  const baseParams = {
    from: rawSearchParams.from,
    to: rawSearchParams.to,
    source: rawSearchParams.source,
    status: rawSearchParams.status,
    user: rawSearchParams.user,
    pageSize: rawSearchParams.pageSize,
  };

  return (
    <>
      {dbError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">DB query failed</p>
          <p className="mt-1 break-all font-mono text-xs">{dbError}</p>
        </div>
      ) : null}

      <Card className="px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-medium">
            พบ {formatNumber(total)} รายการ
          </h2>
          <p className="text-xs text-muted-foreground">
            แสดง {formatNumber(start)}–{formatNumber(end)} จาก{" "}
            {formatNumber(total)}
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">ไม่มีข้อมูล</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Sales</TableHead>
                <TableHead>Recall group</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Last contact</TableHead>
                <TableHead>Last updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.cusId}>
                  <TableCell>
                    <div className="font-medium">{c.cusName ?? "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      {c.cusCompany ?? "—"}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {c.cusTel1 || "—"}
                  </TableCell>
                  <TableCell>{c.salesFullName}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {c.recallGroup ?? "—"}
                  </TableCell>
                  <TableCell>
                    {c.cusSource
                      ? SOURCE_LABEL[c.cusSource] ?? c.cusSource
                      : "—"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {c.cdLastDatetime ? formatDateTime(c.cdLastDatetime) : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {c.cdUpdatedDate ? formatDateTime(c.cdUpdatedDate) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {lastPage > 1 ? (
          <div className="flex items-center justify-between gap-2 pt-2">
            <Button asChild variant="outline" disabled={filter.page <= 1}>
              <Link
                href={buildPageHref(
                  baseParams,
                  Math.max(1, filter.page - 1),
                  pathname,
                )}
                aria-disabled={filter.page <= 1}
              >
                ← ก่อนหน้า
              </Link>
            </Button>
            <span className="text-xs text-muted-foreground">
              หน้า {formatNumber(filter.page)} / {formatNumber(lastPage)}
            </span>
            <Button
              asChild
              variant="outline"
              disabled={filter.page >= lastPage}
            >
              <Link
                href={buildPageHref(
                  baseParams,
                  Math.min(lastPage, filter.page + 1),
                  pathname,
                )}
                aria-disabled={filter.page >= lastPage}
              >
                ถัดไป →
              </Link>
            </Button>
          </div>
        ) : null}
      </Card>
    </>
  );
}
