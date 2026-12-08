import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Segmented } from "@/components/form";
import { Page, PageHeader, SectionTitle, Stat } from "@/components/layout";
import { addDays } from "@/domain/dates";
import { daySummary, moneyIn, moneyOut, sumSummaries, type DaySummary } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { isActive } from "@/domain/records";
import { formatDate, sw, weekdayLabel } from "@/i18n/sw";
import { useLedger, useToday } from "@/store/ledger";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: `${sw.reports.title} — dukaLedger` }] }),
  component: Reports,
});

type Range = "week" | "month";

function Reports() {
  const { records } = useLedger();
  const { today } = useToday();
  const [range, setRange] = useState<Range>("week");

  const view = useMemo(() => {
    const days = range === "week" ? 7 : 30;
    const dates = Array.from({ length: days }, (_, i) => addDays(today, i - days + 1));
    const daily = dates.map((d) => ({ date: d, s: daySummary(records, d) }));
    const total = sumSummaries(daily.map((d) => d.s));

    // A week shows each day; a month groups into five 6-day bars.
    const size = range === "week" ? 1 : 6;
    const bars: { label: string; title: string; sales: number; out: number }[] = [];
    for (let i = 0; i < daily.length; i += size) {
      const chunk = daily.slice(i, i + size);
      const s: DaySummary = sumSummaries(chunk.map((d) => d.s));
      const last = chunk[chunk.length - 1]!.date;
      bars.push({
        label:
          size === 1 ? weekdayLabel(last) : `${Number(last.slice(8))}/${Number(last.slice(5, 7))}`,
        title:
          size === 1 ? formatDate(last) : `${formatDate(chunk[0]!.date)} – ${formatDate(last)}`,
        sales: s.sales,
        out: moneyOut(s),
      });
    }

    const from = dates[0]!;
    const items = new Map<string, number>();
    for (const r of records) {
      if (r.type !== "sale" || !isActive(r) || r.businessDate < from || r.businessDate > today)
        continue;
      items.set(r.description, (items.get(r.description) ?? 0) + r.total);
    }
    const top = [...items.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = Math.max(1, ...bars.flatMap((b) => [b.sales, b.out]));
    return { total, bars, top, max, from };
  }, [records, today, range]);

  const t = view.total;
  const breakdown: [string, number, string][] = [
    [sw.reports.creditGiven, t.creditGiven, "text-deni"],
    [sw.reports.repaid, t.repayments, "text-sale"],
    [sw.reports.runningExpenses, t.runningExpenses, "text-expense"],
    [sw.reports.stockPurchases, t.stockPurchases, "text-expense"],
    [sw.reports.household, t.householdMoney + t.householdGoods, "text-expense"],
  ];

  return (
    <Page>
      <PageHeader title={sw.reports.title} />

      <div className="mt-4">
        <Segmented<Range>
          label={sw.reports.title}
          value={range}
          onChange={setRange}
          options={[
            { value: "week", label: sw.reports.week },
            { value: "month", label: sw.reports.month },
          ]}
        />
      </div>

      <section className="hero relative mt-4 overflow-hidden rounded-[2rem] p-5">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-white/10"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-20 right-12 h-36 w-36 rounded-full bg-white/10"
        />
        <p className="relative text-sm font-bold">{sw.reports.sales}</p>
        <p className="relative mt-1 text-[2.25rem] font-extrabold leading-tight tabular-nums tracking-tight">
          {formatTsh(t.sales)}
        </p>
        <p className="relative mt-2 text-sm">
          {formatDate(view.from)} – {formatDate(today)}
        </p>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat
          label={sw.reports.moneyIn}
          value={formatTsh(moneyIn(t))}
          tone="sale"
          icon={ArrowDownLeft}
        />
        <Stat
          label={sw.reports.moneyOut}
          value={formatTsh(moneyOut(t))}
          tone="expense"
          icon={ArrowUpRight}
        />
      </div>

      <section className="glass mt-4 rounded-[1.75rem] p-5">
        <h2 className="text-base font-extrabold text-foreground">{sw.reports.chart}</h2>
        <div className="mt-2 flex items-center gap-4 text-sm font-bold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-sale" aria-hidden /> {sw.reports.sales}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-expense" aria-hidden /> {sw.reports.moneyOut}
          </span>
        </div>
        <div className="mt-4 flex h-44 items-end justify-between gap-2">
          {view.bars.map((b) => (
            <div
              key={b.title}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
              role="img"
              aria-label={`${b.title}: ${sw.reports.sales} ${formatTsh(b.sales)}, ${sw.reports.moneyOut} ${formatTsh(b.out)}`}
            >
              <div className="flex h-36 w-full items-end justify-center gap-1">
                <div
                  className="w-1/2 max-w-3 rounded-full bg-sale"
                  style={{ height: `${(b.sales / view.max) * 100}%` }}
                />
                <div
                  className="w-1/2 max-w-3 rounded-full bg-expense"
                  style={{ height: `${(b.out / view.max) * 100}%` }}
                />
              </div>
              <span className="truncate text-xs font-bold text-muted-foreground">{b.label}</span>
            </div>
          ))}
        </div>
      </section>

      <SectionTitle>{sw.reports.breakdown}</SectionTitle>
      <section className="surface-light sheet rounded-[2rem] px-5 py-1">
        <dl className="divide-y divide-border">
          {breakdown.map(([label, amount, color]) => (
            <div key={label} className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-sm font-bold text-muted-foreground">{label}</dt>
              <dd className={`text-base font-extrabold tabular-nums ${color}`}>
                {formatTsh(amount)}
              </dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-3 py-3">
            <dt className="text-sm font-bold text-muted-foreground">
              {sw.reports.moneyIn}: {sw.reports.cash} / {sw.reports.mobile}
            </dt>
            <dd className="text-right text-sm font-extrabold tabular-nums text-foreground">
              {formatTsh(t.cashIn)} / {formatTsh(t.mobileIn)}
            </dd>
          </div>
        </dl>
      </section>

      <SectionTitle>{sw.reports.topItems}</SectionTitle>
      <section className="surface-light sheet rounded-[2rem] px-5 py-2">
        <ul className="divide-y divide-border">
          {view.top.map(([item, total], i) => (
            <li
              key={item}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3"
            >
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sale-soft text-sm font-extrabold text-sale">
                {i + 1}
              </span>
              <span className="truncate text-base font-bold text-foreground">{item}</span>
              <span className="text-base font-extrabold tabular-nums text-sale">
                {formatTsh(total)}
              </span>
            </li>
          ))}
          {view.top.length === 0 && (
            <li className="py-6 text-center text-sm text-muted-foreground">{sw.reports.noSales}</li>
          )}
        </ul>
      </section>

      <p className="tint mt-4 rounded-3xl p-4 text-sm text-foreground">{sw.reports.profitNote}</p>
    </Page>
  );
}
