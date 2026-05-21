/**
 * Notebook drill-down — `/notebook/list` (standalone).
 *
 * Reachable by direct URL, refresh, or hard nav. Soft nav from the
 * /notebook KPI cards intercepts to render this view inside a Dialog
 * — see `../@modal/(.)list/page.tsx`. Both code paths reuse
 * `NotebookListBody` for the table + pagination.
 */

import Link from "next/link";

import { formatDate } from "@/lib/format";

import { NotebookListBody } from "./_components/notebook-list-body";
import { getNotebookList, getNotebookListCount } from "./_queries";
import { NotebookListFilterSchema, TYPE_LABEL } from "./_schemas";

const WORKFLOW_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  standard: "Standard",
  lead_queue: "Lead queue",
};

export default async function NotebookListStandalonePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = NotebookListFilterSchema.parse(raw);

  let rows: Awaited<ReturnType<typeof getNotebookList>> = [];
  let total = 0;
  let dbError: string | null = null;
  try {
    [rows, total] = await Promise.all([
      getNotebookList(filter),
      getNotebookListCount(filter),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  // Back link preserves date+workflow
  const backParams = new URLSearchParams();
  if (raw.from) backParams.set("from", raw.from);
  if (raw.to) backParams.set("to", raw.to);
  if (raw.workflow) backParams.set("workflow", raw.workflow);
  const backHref = `/notebook${
    backParams.toString() ? `?${backParams.toString()}` : ""
  }`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-muted-foreground">
            <Link href={backHref} className="underline-offset-2 hover:underline">
              ← Notebook
            </Link>
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">
            {TYPE_LABEL[filter.type]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ช่วง: {formatDate(filter.from, "medium")} —{" "}
            {formatDate(filter.to, "medium")} · Workflow:{" "}
            {WORKFLOW_LABEL[filter.workflow] ?? filter.workflow}
            {filter.user ? ` · User #${filter.user}` : null}
          </p>
        </div>
      </div>

      <NotebookListBody
        filter={filter}
        rows={rows}
        total={total}
        dbError={dbError}
        rawSearchParams={raw}
      />
    </div>
  );
}
