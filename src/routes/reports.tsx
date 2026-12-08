import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useLedger } from "@/store/ledger";
import { formatTsh } from "@/domain/money";
import { addDays, businessDate, weekdayShort } from "@/domain/dates";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "Reports — dukaLedger" },
      {
        name: "description",
        content: "Weekly and monthly sales vs expenses, plus your top selling items.",
      },
      { property: "og:title", content: "Reports — dukaLedger" },
      { property: "og:description", content: "See how your duka performed this week or month." },
    ],
  }),
  component: Reports,
});

function isoDaysAgo(days: number) {
  return addDays(businessDate(), -days);
}

function Reports() {
  const { entries } = useLedger();
  const [range, setRange] = useState<"week" | "month">("week");

  const days = range === "week" ? 7 : 30;
  const buckets = range === "week" ? 7 : 5; // 7 days, or 5 six-day blocks
  const perBucket = Math.ceil(days / buckets);
  const start = isoDaysAgo(days - 1);

  const scoped = entries.filter((e) => e.date >= start);

  const chart = Array.from({ length: buckets }, (_, i) => {
    const endOffset = days - 1 - i * perBucket;
    const startOffset = Math.max(endOffset - perBucket + 1, 0);
    const from = isoDaysAgo(endOffset);
    const to = isoDaysAgo(startOffset);
    const inRange = scoped.filter((e) => e.date >= from && e.date <= to);
    return {
      label: range === "week" ? weekdayShort(from) : to.slice(5),
      sales: inRange.filter((e) => e.type === "sale").reduce((s, e) => s + e.amount, 0),
      expenses: inRange.filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0),
    };
  });

  const max = Math.max(1, ...chart.flatMap((c) => [c.sales, c.expenses]));
  const totalSales = scoped.filter((e) => e.type === "sale").reduce((s, e) => s + e.amount, 0);
  const totalExpenses = scoped
    .filter((e) => e.type === "expense")
    .reduce((s, e) => s + e.amount, 0);

  const topItems = Object.entries(
    scoped
      .filter((e) => e.type === "sale")
      .reduce<Record<string, number>>((acc, e) => {
        acc[e.item] = (acc[e.item] ?? 0) + e.amount;
        return acc;
      }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-extrabold text-foreground">Reports</h1>
      <p className="text-sm text-muted-foreground">Ripoti ya mauzo na matumizi</p>

      <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-card p-1">
        {(["week", "month"] as const).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={`rounded-xl py-3 text-sm font-extrabold ${
              range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {r === "week" ? "This week" : "This month"}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-card p-4 shadow-sm">
          <p className="text-xs font-bold text-muted-foreground">Mauzo</p>
          <p className="mt-1 text-xl font-extrabold text-sale">{formatTsh(totalSales)}</p>
        </div>
        <div className="rounded-2xl bg-card p-4 shadow-sm">
          <p className="text-xs font-bold text-muted-foreground">Matumizi</p>
          <p className="mt-1 text-xl font-extrabold text-expense">{formatTsh(totalExpenses)}</p>
        </div>
      </div>

      <section className="mt-4 rounded-2xl bg-card p-4 shadow-sm">
        <div className="flex items-center gap-4 text-xs font-bold">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="h-3 w-3 rounded-sm bg-sale" /> Mauzo
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="h-3 w-3 rounded-sm bg-expense" /> Matumizi
          </span>
        </div>

        <div className="mt-4 flex h-44 items-end justify-between gap-2">
          {chart.map((c, i) => (
            <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <div className="flex h-36 w-full items-end justify-center gap-1">
                <div
                  className="w-1/2 rounded-t-md bg-sale"
                  style={{ height: `${(c.sales / max) * 100}%` }}
                />
                <div
                  className="w-1/2 rounded-t-md bg-expense"
                  style={{ height: `${(c.expenses / max) * 100}%` }}
                />
              </div>
              <span className="truncate text-[11px] font-bold text-muted-foreground">
                {c.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-4 rounded-2xl bg-card p-4 shadow-sm">
        <h2 className="text-base font-extrabold text-foreground">Top 5 selling items</h2>
        <ul className="mt-3 space-y-3">
          {topItems.map(([item, total], i) => (
            <li key={item} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sale-soft text-xs font-extrabold text-sale">
                {i + 1}
              </span>
              <span className="truncate text-sm font-bold text-foreground">{item}</span>
              <span className="shrink-0 text-sm font-extrabold text-sale">{formatTsh(total)}</span>
            </li>
          ))}
          {topItems.length === 0 && (
            <li className="text-sm font-bold text-muted-foreground">No sales yet.</li>
          )}
        </ul>
      </section>
    </div>
  );
}
