import { ArrowDownLeft, ArrowUpRight, Users } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BankSheet, IconTile, Page, TabHeader } from "@/components/layout";
import { addDays } from "@/domain/dates";
import {
  daySummary,
  estimatedProfit,
  marginOf,
  moneyIn,
  moneyOut,
  sumSummaries,
  type DaySummary,
} from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { realProfit, type RealProfit } from "@/domain/real-profit";
import { isActive } from "@/domain/records";
import { formatDate, sw, weekdayLabel } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useLedger, useToday } from "@/store/ledger";

export const Route = createFileRoute("/reports")({
  head: () => ({ meta: [{ title: `${sw.reports.title} — dukaLedger` }] }),
  component: Reports,
});

type Range = "week" | "month";

function Reports() {
  const { records, shop, products } = useLedger();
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
    const real = realProfit(
      records.filter((r) => r.businessDate >= from && r.businessDate <= today),
      products,
    );
    return { total, bars, top, max, from, real };
  }, [records, products, today, range]);

  const t = view.total;
  const breakdown: [string, number, "in" | "out" | "deni"][] = [
    [sw.reports.creditGiven, t.creditGiven, "deni"],
    [sw.reports.repaid, t.repayments, "in"],
    [sw.reports.runningExpenses, t.runningExpenses, "out"],
    [sw.reports.stockPurchases, t.stockPurchases, "out"],
    [sw.reports.household, t.householdMoney + t.householdGoods, "out"],
  ];

  return (
    <Page>
      <TabHeader
        title={sw.reports.title}
        subtitle={sw.reports.subtitle}
        action={
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as Range)}
            aria-label={sw.reports.period}
            className="min-h-11 shrink-0 rounded-xl border border-white/35 bg-transparent px-2 text-sm text-white [&>option]:text-black"
          >
            <option value="week">{sw.reports.week}</option>
            <option value="month">{sw.reports.month}</option>
          </select>
        }
      />
      <p className="mt-2 text-[13px] text-muted-foreground">
        {sw.reports.sales} · {formatDate(view.from)} – {formatDate(today)}
      </p>
      <p className="break-words text-[28px] font-extrabold leading-tight tabular-nums">
        {formatTsh(t.sales)}
      </p>

      {/* Income and spent tiles (.sum). */}
      <div className="mb-3.5 mt-3 grid grid-cols-2 gap-2.5 [&>div]:min-w-0">
        <div className="bank-glass rounded-[18px] px-3.5 py-3 text-xs text-muted-foreground">
          {sw.reports.moneyIn}
          <b className="block break-words text-base font-bold leading-tight tabular-nums text-sale">
            +{formatTsh(moneyIn(t))}
          </b>
        </div>
        <div className="bank-glass rounded-[18px] px-3.5 py-3 text-xs text-muted-foreground">
          {sw.reports.moneyOut}
          <b className="block break-words text-base font-bold leading-tight tabular-nums text-expense">
            −{formatTsh(moneyOut(t))}
          </b>
        </div>
      </div>

      {/* Bars on glass (.chart). */}
      <section className="bank-glass rounded-[20px] px-3.5 pb-3 pt-3.5">
        <h2 className="sr-only">{sw.reports.chart}</h2>
        <div className="flex h-[130px] items-end gap-2">
          {view.bars.map((b) => (
            <div
              key={b.title}
              className="flex h-full min-w-0 flex-1 items-end"
              role="img"
              aria-label={`${b.title}: ${sw.reports.sales} ${formatTsh(b.sales)}, ${sw.reports.moneyOut} ${formatTsh(b.out)}`}
            >
              <div
                className="min-h-1 w-full rounded-[8px_8px_4px_4px] bg-[linear-gradient(180deg,#7cc8f0,#3a7bd5)]"
                style={{ height: `${(b.sales / view.max) * 100}%` }}
              />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-2">
          {view.bars.map((b) => (
            <span
              key={b.title}
              className="min-w-0 flex-1 truncate text-center text-[10.5px] text-muted-foreground"
            >
              {b.label}
            </span>
          ))}
        </div>
      </section>

      {/* The light sheet: breakdown and top items (.bs, .pr). */}
      <BankSheet>
        <Profit sales={t.sales} running={t.runningExpenses} margin={shop?.margin} />
        <RealProfitBox real={view.real} />
        <div className="flex items-center justify-between text-[17px] font-bold">
          {sw.reports.breakdown}
        </div>
        <div className="mb-0.5 mt-1.5 flex justify-between text-xs text-muted-foreground">
          <span>
            {sw.reports.cash} {formatTsh(t.cashIn)} · {sw.reports.mobile} {formatTsh(t.mobileIn)}
          </span>
        </div>
        {breakdown.map(([label, amount, kind]) => (
          <div key={label} className="flex items-center gap-3 py-[9px]">
            <IconTile
              icon={kind === "in" ? ArrowDownLeft : kind === "deni" ? Users : ArrowUpRight}
              tone={kind === "in" ? "sale" : kind === "deni" ? "deni" : "expense"}
              className="rounded-full"
            />
            <b className="min-w-0 flex-1 truncate text-sm font-bold">{label}</b>
            <span
              className={cn(
                "shrink-0 text-sm font-bold tabular-nums",
                kind === "in" ? "text-sale" : kind === "deni" ? "text-deni" : "text-expense",
              )}
            >
              {kind === "out" ? "−" : ""}
              {formatTsh(amount)}
            </span>
          </div>
        ))}

        <div className="mt-4 flex items-center justify-between text-[17px] font-bold">
          {sw.reports.topItems}
        </div>
        {view.top.map(([item, total], i) => (
          <div key={item} className="flex items-center gap-3 py-[9px]">
            <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[14px] bg-sale-soft text-sm font-bold text-sale">
              {i + 1}
            </span>
            <b className="min-w-0 flex-1 truncate text-sm font-bold">{item}</b>
            <span className="shrink-0 text-sm font-bold tabular-nums text-sale">
              {formatTsh(total)}
            </span>
          </div>
        ))}
        {view.top.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">{sw.reports.noSales}</p>
        )}
      </BankSheet>
    </Page>
  );
}

/** The estimated profit and how it was worked out (docs/01-data-model.md, "Profit"). */
function Profit({
  sales,
  running,
  margin,
}: {
  sales: number;
  running: number;
  margin: number | undefined;
}) {
  const profit = estimatedProfit({ sales, runningExpenses: running }, margin);
  if (margin === undefined || profit === null) {
    return (
      <div className="mb-4 rounded-[18px] bg-muted p-3.5 text-[13px] text-foreground">
        <p>{sw.reports.profitNoMargin}</p>
        <Link
          to="/settings"
          className="mt-2 inline-flex min-h-11 items-center font-bold text-primary"
        >
          {sw.reports.profitSetMargin}
        </Link>
      </div>
    );
  }
  return (
    <section aria-labelledby="profit" className="mb-4 rounded-[18px] bg-muted p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="profit" className="text-[15px] font-bold text-foreground">
          {sw.reports.profit}
        </h2>
        <b
          className={cn(
            "text-lg font-extrabold tabular-nums",
            profit < 0 ? "text-expense" : "text-sale",
          )}
        >
          {profit < 0 ? "−" : ""}
          {formatTsh(Math.abs(profit))}
        </b>
      </div>
      <dl className="mt-2 space-y-1 text-[13px] text-muted-foreground">
        <div className="flex justify-between gap-3">
          <dt>{sw.reports.profitSales(margin)}</dt>
          <dd className="tabular-nums">{formatTsh(marginOf(sales, margin))}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{sw.reports.profitRunning}</dt>
          <dd className="tabular-nums">−{formatTsh(running)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[12.5px] text-muted-foreground">{sw.reports.profitHow}</p>
    </section>
  );
}

/** Real profit for the sales that name a product with a cost, and how much of the sales it covers. */
function RealProfitBox({ real }: { real: RealProfit }) {
  if (real.counted === 0) return null;
  return (
    <section aria-labelledby="real-profit" className="mb-4 rounded-[18px] bg-muted p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="real-profit" className="text-[15px] font-bold text-foreground">
          {sw.reports.realProfit}
        </h2>
        <b
          className={cn(
            "text-lg font-extrabold tabular-nums",
            real.profit < 0 ? "text-expense" : "text-sale",
          )}
        >
          {real.profit < 0 ? "−" : ""}
          {formatTsh(Math.abs(real.profit))}
        </b>
      </div>
      <p className="mt-2 text-[13px] text-muted-foreground">
        {sw.reports.realProfitCounted(real.counted)}
        {real.leftOut > 0 && ` · ${sw.reports.realProfitLeftOut(real.leftOut)}`}
      </p>
      <p className="mt-1 text-[12.5px] text-muted-foreground">{sw.reports.realProfitHow}</p>
    </section>
  );
}
