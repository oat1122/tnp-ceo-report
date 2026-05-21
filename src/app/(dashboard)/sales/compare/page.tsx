/**
 * `/sales/compare`
 *
 * Free-form recall comparison: each "slot" = (sales user, date range).
 * Up to MAX_SLOTS slots are rendered side-by-side as a grouped BarChart
 * showing all 4 metrics (Total / Waiting / InCriteria / Made).
 *
 * URL is the source of truth — slots are encoded as parallel CSV lists
 * so links are shareable. `Apply` in the editor pushes the new URL;
 * filter parsing is defensive (bad slots silently dropped).
 */

import { Card } from "@/components/ui/card";
import { formatDate, formatNumber } from "@/lib/format";

import { CompareChart } from "./_components/compare-chart";
import { SlotEditor } from "./_components/slot-editor";
import {
  getActiveSalesUsers,
  getCompareSlotResults,
  type SlotResult,
} from "./_queries";
import { CompareFilterSchema } from "./_schemas";

const SOURCE_LABEL: Record<string, string> = {
  all: "ทั้งหมด",
  sales: "Sales",
  telesales: "Telesales",
  online: "Online",
  office: "Walk-in",
};

function slotLabel(s: SlotResult, idx: number): string {
  // Compact label so the x-axis stays readable.
  const shortFrom = formatDate(s.from, "short");
  const shortTo = formatDate(s.to, "short");
  const sales = s.fullName.replace(/\s*\([^)]*\)\s*$/, "").trim() || s.fullName;
  return `#${idx + 1} ${sales} · ${shortFrom}–${shortTo}`;
}

export default async function CompareChartPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const raw = await searchParams;
  const filter = CompareFilterSchema.parse(raw);

  let salesUsers: Awaited<ReturnType<typeof getActiveSalesUsers>> = [];
  let results: SlotResult[] = [];
  let dbError: string | null = null;

  try {
    [salesUsers, results] = await Promise.all([
      getActiveSalesUsers(),
      getCompareSlotResults(filter.slots, filter.source),
    ]);
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  const chartData = results.map((r, i) => ({
    label: slotLabel(r, i),
    total: r.bucket.total,
    waiting: r.bucket.waiting,
    inCriteria: r.bucket.inCriteria,
    made: r.bucket.made,
    created: r.bucket.created,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          กราฟเปรียบเทียบ
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          เปรียบเทียบ sales หลายคน × ช่วงเวลาอิสระ — เลือกได้สูงสุด 6 slot
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Source: {SOURCE_LABEL[filter.source] ?? filter.source} ·{" "}
          {filter.slots.length === 0
            ? "ยังไม่มี slot"
            : `${filter.slots.length} slot ปัจจุบัน`}
        </p>
      </div>

      {dbError ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          <p className="font-semibold">DB query failed</p>
          <p className="mt-1 break-all font-mono text-xs">{dbError}</p>
        </div>
      ) : null}

      <Card className="px-6">
        <h2 className="text-lg font-medium">เพิ่ม / แก้ slot</h2>
        <SlotEditor
          initialSlots={filter.slots}
          initialSource={filter.source}
          salesUsers={salesUsers}
        />
      </Card>

      <Card className="px-6">
        <div>
          <h2 className="text-lg font-medium">กราฟเปรียบเทียบ</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            แต่ละ slot = (sales × ช่วง) · 5 แท่งต่อ slot — Total / Wait / InC /
            Made / Created
          </p>
        </div>
        <CompareChart data={chartData} />
      </Card>

      {results.length > 0 ? (
        <Card className="px-6">
          <h2 className="text-lg font-medium">รายละเอียดแต่ละ slot</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((r, i) => (
              <div
                key={`${r.userId}-${i}`}
                className="rounded-lg border border-border bg-card/50 p-3"
              >
                <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  #{i + 1}
                </div>
                <div className="text-sm font-medium">{r.fullName}</div>
                <div className="text-xs text-muted-foreground">
                  {formatDate(r.from, "medium")} — {formatDate(r.to, "medium")}
                </div>
                <div className="mt-2 grid grid-cols-5 gap-2 text-xs tabular-nums">
                  <div>
                    <div className="text-muted-foreground">Total</div>
                    <div className="font-semibold">
                      {formatNumber(r.bucket.total)}
                    </div>
                  </div>
                  <div>
                    <div className="text-destructive">Wait</div>
                    <div className="font-semibold text-destructive">
                      {formatNumber(r.bucket.waiting)}
                    </div>
                  </div>
                  <div>
                    <div className="text-success">InC</div>
                    <div className="font-semibold text-success">
                      {formatNumber(r.bucket.inCriteria)}
                    </div>
                  </div>
                  <div>
                    <div className="text-info">Made</div>
                    <div className="font-semibold text-info">
                      {formatNumber(r.bucket.made)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">New</div>
                    <div className="font-semibold">
                      {formatNumber(r.bucket.created)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
