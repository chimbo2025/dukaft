import { ArrowDownLeft, ArrowUpRight, ChevronLeft, Users } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BankSheet, IconTile, Initials, Page, headerButtonClass } from "@/components/layout";
import { addDays } from "@/domain/dates";
import { daySummary, moneyIn, moneyOut, sumSummaries, type DaySummary } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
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
  const breakdown: [string, number, "in" | "out" | "deni"][] = [
    [sw.reports.creditGiven, t.creditGiven, "deni"],
    [sw.reports.repaid, t.repayments, "in"],
    [sw.reports.runningExpenses, t.runningExpenses, "out"],
    [sw.reports.stockPurchases, t.stockPurchases, "out"],
    [sw.reports.household, t.householdMoney + t.householdGoods, "out"],
  ];

  return (
    <Page className="pt-2">
      {/* Back, title and period select (.wbar). */}
      <div className="flex min-h-[52px] items-center justify-between gap-2">
        <Link to="/" aria-label={sw.common.back} className={headerButtonClass}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </Link>
        <h1 className="text-lg font-bold">{sw.reports.title}</h1>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value as Range)}
          aria-label={sw.reports.period}
          className="min-h-11 rounded-[10px] border border-white/35 bg-transparent px-2 text-sm text-white [&>option]:text-black"
        >
          <option value="week">{sw.reports.week}</option>
          <option value="month">{sw.reports.month}</option>
        </select>
      </div>

      <p className="mt-2 text-[13px] text-[#cdd9ea]">
        {sw.reports.sales} · {formatDate(view.from)} – {formatDate(today)}
      </p>
      <p className="text-[2rem] font-extrabold leading-tight tabular-nums">{formatTsh(t.sales)}</p>

      {/* Income and spent tiles (.sum). */}
      <div className="mb-3.5 mt-3 grid grid-cols-2 gap-2.5">
        <div className="bank-glass rounded-[18px] px-3.5 py-3 text-xs text-[#cdd9ea]">
          {sw.reports.moneyIn}
          <b className="block truncate text-lg font-bold tabular-nums text-[#7fe0a6]">
            +{formatTsh(moneyIn(t))}
          </b>
        </div>
        <div className="bank-glass rounded-[18px] px-3.5 py-3 text-xs text-[#cdd9ea]">
          {sw.reports.moneyOut}
          <b className="block truncate text-lg font-bold tabular-nums text-[#ffb3b5]">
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
              className="min-w-0 flex-1 truncate text-center text-[10.5px] text-[#cdd9ea]"
            >
              {b.label}
            </span>
          ))}
        </div>
      </section>

      {/* The light sheet: breakdown and top items (.bs, .pr). */}
      <BankSheet>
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
            <Initials name={item} />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-sm font-bold">{item}</b>
              <small className="text-[11px] text-muted-foreground">#{i + 1}</small>
            </span>
            <span className="shrink-0 text-sm font-bold tabular-nums text-sale">
              {formatTsh(total)}
            </span>
          </div>
        ))}
        {view.top.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">{sw.reports.noSales}</p>
        )}

        <p className="mt-3 rounded-[18px] bg-muted p-3.5 text-[13px] text-foreground">
          {sw.reports.profitNote}
        </p>
      </BankSheet>
    </Page>
  );
}
