/**
 * Server component — inner content of the notebook drill-down view.
 *
 * Reused by:
 *   - list/page.tsx                   — standalone full-page route
 *   - @modal/(.)list/page.tsx         — intercepted modal version
 *
 * Renders: dbError box (if any) + Card with table + URL-driven pagination.
 * Page chrome (h1 / DialogTitle) is supplied by the caller.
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

import type { NotebookListRow } from "../_queries";
import type { NotebookListFilter } from "../_schemas";

const ACTION_LABEL: Record<string, string> = {
  created: "สร้าง",
  updated: "แก้ไข",
  claimed: "Claim",
  converted: "Convert",
};

const WORKFLOW_LABEL: Record<string, string> = {
  standard: "Standard",
  lead_queue: "Lead queue",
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

export function NotebookListBody({
  filter,
  rows,
  total,
  dbError,
  rawSearchParams,
  pathname = "/notebook/list",
}: {
  filter: NotebookListFilter;
  rows: NotebookListRow[];
  total: number;
  dbError: string | null;
  rawSearchParams: Record<string, string | undefined>;
  pathname?: string;
}) {
  const lastPage = Math.max(1, Math.ceil(total / filter.pageSize));
  const start = total === 0 ? 0 : (filter.page - 1) * filter.pageSize + 1;
  const end = Math.min(total, filter.page * filter.pageSize);

  const baseParams = {
    type: rawSearchParams.type,
    from: rawSearchParams.from,
    to: rawSearchParams.to,
    workflow: rawSearchParams.workflow,
    user: rawSearchParams.user,
    pageSize: rawSearchParams.pageSize,
  };

  const isActivity = filter.type === "activities";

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
                <TableHead>{isActivity ? "Action" : "Event"}</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>{isActivity ? "Actor" : "Sales"}</TableHead>
                <TableHead>Workflow</TableHead>
                <TableHead>{isActivity ? "When" : "At"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.rowKey}>
                  <TableCell>
                    <div className="font-medium">
                      {r.customerName ?? "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      #{r.notebookId}
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {r.contactNumber || "—"}
                  </TableCell>
                  <TableCell className="text-xs uppercase tracking-wide">
                    {ACTION_LABEL[r.eventLabel] ?? r.eventLabel}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.status ?? "—"}
                  </TableCell>
                  <TableCell>{r.salesName}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {WORKFLOW_LABEL[r.workflow] ?? r.workflow}
                  </TableCell>
                  <TableCell className="text-xs">
                    {r.occurredAt ? formatDateTime(r.occurredAt) : "—"}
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
