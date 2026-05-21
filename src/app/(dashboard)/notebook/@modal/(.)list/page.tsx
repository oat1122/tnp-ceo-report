/**
 * Intercepted route — renders the notebook drill-down inside a Dialog
 * when reached via soft nav from /notebook. Hard nav / refresh hits
 * `list/page.tsx` (standalone) instead.
 */

import { formatDate } from "@/lib/format";

import { NotebookListBody } from "../../list/_components/notebook-list-body";
import {
  getNotebookList,
  getNotebookListCount,
} from "../../list/_queries";
import {
  NotebookListFilterSchema,
  TYPE_LABEL,
} from "../../list/_schemas";
import { NotebookListModal } from "../../_components/notebook-list-modal";

const WORKFLOW_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  standard: "Standard",
  lead_queue: "Lead queue",
};

export default async function InterceptedNotebookListPage({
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

  const description = `${formatDate(filter.from, "medium")} — ${formatDate(filter.to, "medium")} · ${WORKFLOW_LABEL[filter.workflow] ?? filter.workflow}${filter.user ? ` · User #${filter.user}` : ""}`;

  return (
    <NotebookListModal title={TYPE_LABEL[filter.type]} description={description}>
      <NotebookListBody
        filter={filter}
        rows={rows}
        total={total}
        dbError={dbError}
        rawSearchParams={raw}
      />
    </NotebookListModal>
  );
}
