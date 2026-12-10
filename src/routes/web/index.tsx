import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { addDays, businessDate } from "@/domain/dates";
import { formatTsh } from "@/domain/money";
import { formatDate, formatTime, sw, weekdayLabel } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import {
  can,
  has,
  messagesOf,
  query,
  request,
  type ApiRealProfit,
  type Device,
  type Summary,
} from "@/web/api";
import { useShop } from "@/web/session";
import { ErrorBox, Loading, NotIncluded, Panel, StatCard, WebHeader, selectClass } from "@/web/ui";

export const Route = createFileRoute("/web/")({
  head: () => ({ meta: [{ title: `${sw.web.menu.overview} — ${sw.web.title}` }] }),
  component: Overview,
});

type Period = "7" | "30" | "custom";

function Overview() {
  const shop = useShop();
  const today = businessDate();
  const [period, setPeriod] = useState<Period>("7");
  const [from, setFrom] = useState(addDays(today, -29));
  const [to, setTo] = useState(today);
  const range =
    period === "custom" ? { from, to } : { from: addDays(today, 1 - Number(period)), to: today };

  const summary = useQuery({
    queryKey: ["web", shop.id, "summary", range],
    queryFn: () => request<Summary>(`shops/${shop.id}/summary${query(range)}`),
    enabled: can.readAll(shop.role) && has(shop, "reports"),
    placeholderData: (previous) => previous,
  });

  if (!can.readAll(shop.role)) return <Navigate to="/web/records" replace />;

  const s = summary.data;
  return (
    <>
      <WebHeader
        title={sw.web.menu.overview}
        subtitle={`${formatDate(range.from)} – ${formatDate(range.to)}`}
        actions={
          <>
            <label className="sr-only" htmlFor="period">
              {sw.web.period}
            </label>
            <select
              id="period"
              className={selectClass}
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
            >
              <option value="7">{sw.web.last7}</option>
              <option value="30">{sw.web.last30}</option>
              <option value="custom">{sw.web.custom}</option>
            </select>
            {period === "custom" && (
              <>
                <input
                  type="date"
                  aria-label={sw.common.from}
                  className={selectClass}
                  value={from}
                  max={to}
                  onChange={(e) => setFrom(e.target.value)}
                />
                <input
                  type="date"
                  aria-label={sw.common.to}
                  className={selectClass}
                  value={to}
                  min={from}
                  max={today}
                  onChange={(e) => setTo(e.target.value)}
                />
              </>
            )}
          </>
        }
      />

      {summary.isError && <ErrorBox messages={messagesOf(summary.error)} />}
      {!has(shop, "reports") ? (
        <div className="space-y-4">
          <NotIncluded feature="reports" />
          <PhonesPanel shopId={shop.id} />
        </div>
      ) : !s ? (
        summary.isPending && <Loading />
      ) : (
        <div className={cn("space-y-4", summary.isFetching && "opacity-70")}>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={sw.reports.sales}
              value={s.total.sales}
              hint={`${sw.web.salesCount}: ${s.salesCount}`}
              tone="sale"
            />
            <StatCard label={sw.reports.moneyIn} value={s.total.moneyIn} tone="sale" />
            <StatCard label={sw.reports.moneyOut} value={s.total.moneyOut} tone="expense" />
            <StatCard
              label={sw.web.debtsTotal}
              value={s.debts.total}
              hint={sw.home.debtors(s.debts.customers)}
              tone="deni"
            />
            {s.suppliersOwed && s.suppliersOwed.total > 0 && (
              <StatCard
                label={sw.suppliers.totalOwed}
                value={s.suppliersOwed.total}
                hint={`${sw.suppliers.title}: ${s.suppliersOwed.suppliers}`}
                tone="deni"
              />
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Panel title={sw.reports.chart}>
              <DayChart days={s.days} />
            </Panel>
            <Panel title={sw.web.cashToday}>
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {formatTsh(s.cashToday)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {sw.web.closedDays}: {s.closedDays}
              </p>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={sw.reports.breakdown}>
              <dl className="divide-y divide-border text-sm">
                {(
                  [
                    [sw.reports.creditGiven, s.total.creditGiven],
                    [sw.reports.repaid, s.total.repayments],
                    [sw.reports.runningExpenses, s.total.runningExpenses],
                    [sw.reports.stockPurchases, s.total.stockPurchases],
                    [sw.reports.household, s.total.householdMoney + s.total.householdGoods],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3 py-2.5">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-bold tabular-nums">{formatTsh(value)}</dd>
                  </div>
                ))}
              </dl>
              <WebProfit summary={s} manage={can.manageShop(shop.role)} />
              <WebRealProfit real={s.realProfit} />
            </Panel>
            <Panel title={sw.reports.topItems}>
              {s.topItems.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {sw.reports.noSales}
                </p>
              ) : (
                <ol className="divide-y divide-border text-sm">
                  {s.topItems.map((item, i) => (
                    <li key={item.description} className="flex items-center gap-3 py-2.5">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {item.description}
                      </span>
                      <span className="font-bold tabular-nums">{formatTsh(item.total)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Panel>
          </div>
          <PhonesPanel shopId={shop.id} />
        </div>
      )}
    </>
  );
}

/** Each linked phone, who uses it and when it last synced. */
function PhonesPanel({ shopId }: { shopId: string }) {
  const devices = useQuery({
    queryKey: ["web", shopId, "devices"],
    queryFn: () => request<{ devices: Device[] }>(`shops/${shopId}/devices`),
  });
  const when = (iso: string) => `${formatDate(iso.slice(0, 10))} ${formatTime(iso)}`;
  const list = devices.data?.devices ?? [];
  return (
    <Panel title={sw.web.phones.title}>
      {devices.isError && <ErrorBox messages={messagesOf(devices.error)} />}
      {devices.isPending ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">{sw.web.phones.none}</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {list.map((d) => (
            <li
              key={d.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"
            >
              <span className="min-w-0">
                <b className="block text-foreground">
                  {d.name || sw.web.phones.unnamed}
                  {d.user && (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      · {d.user.name || d.user.email}
                    </span>
                  )}
                </b>
                <span className="text-muted-foreground">
                  {sw.web.phones.received(d.recordsReceived)}
                </span>
              </span>
              <span className="text-muted-foreground">
                {d.lastSyncAt ? sw.web.phones.lastSync(when(d.lastSyncAt)) : sw.web.phones.never}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Sales and money out per day; longer ranges are grouped so bars stay readable. */
function DayChart({ days }: { days: Summary["days"] }) {
  const size = Math.max(1, Math.ceil(days.length / 15));
  const bars: { label: string; title: string; sales: number; out: number }[] = [];
  for (let i = 0; i < days.length; i += size) {
    const chunk = days.slice(i, i + size);
    const last = chunk[chunk.length - 1]!.date;
    bars.push({
      label:
        size === 1 && days.length <= 7
          ? weekdayLabel(last)
          : `${Number(last.slice(8))}/${Number(last.slice(5, 7))}`,
      title: size === 1 ? formatDate(last) : `${formatDate(chunk[0]!.date)} – ${formatDate(last)}`,
      sales: chunk.reduce((sum, d) => sum + d.sales, 0),
      out: chunk.reduce((sum, d) => sum + d.moneyOut, 0),
    });
  }
  const max = Math.max(1, ...bars.flatMap((b) => [b.sales, b.out]));
  return (
    <div>
      <div
        className="flex h-48 items-end gap-1.5 sm:gap-2"
        role="img"
        aria-label={sw.reports.chart}
      >
        {bars.map((b) => (
          <div
            key={b.title}
            className="flex h-full min-w-0 flex-1 flex-col justify-end"
            title={`${b.title}: ${formatTsh(b.sales)} / ${formatTsh(b.out)}`}
          >
            <div className="flex h-full items-end justify-center gap-0.5">
              <span
                className="w-1/2 max-w-4 rounded-t-md bg-sale"
                style={{ height: `${(b.sales / max) * 100}%` }}
              />
              <span
                className="w-1/2 max-w-4 rounded-t-md bg-expense/70"
                style={{ height: `${(b.out / max) * 100}%` }}
              />
            </div>
            <span className="mt-1.5 truncate text-center text-[10.5px] text-muted-foreground">
              {b.label}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-sale" aria-hidden />
          {sw.reports.sales}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-expense/70" aria-hidden />
          {sw.reports.moneyOut}
        </span>
      </p>
    </div>
  );
}

/** The estimated profit from the server, with how it was worked out (docs/01-data-model.md, "Profit"). */
function WebProfit({ summary, manage }: { summary: Summary; manage: boolean }) {
  const profit = summary.total.estimatedProfit;
  if (summary.margin === null || profit == null) {
    return (
      <div className="mt-3 rounded-[14px] bg-muted p-3 text-xs text-muted-foreground">
        <p>{sw.reports.profitNoMargin}</p>
        {manage && (
          <Link to="/web/settings" className="mt-1 inline-block font-bold text-primary">
            {sw.reports.profitSetMargin}
          </Link>
        )}
      </div>
    );
  }
  return (
    <section aria-labelledby="web-profit" className="mt-3 rounded-[14px] bg-muted p-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="web-profit" className="text-sm font-bold text-foreground">
          {sw.reports.profit}
        </h3>
        <b
          className={cn(
            "text-lg font-bold tabular-nums",
            profit < 0 ? "text-expense" : "text-sale",
          )}
        >
          {profit < 0 ? "−" : ""}
          {formatTsh(Math.abs(profit))}
        </b>
      </div>
      <dl className="mt-1.5 space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between gap-3">
          <dt>{sw.reports.profitSales(summary.margin)}</dt>
          <dd className="tabular-nums">{formatTsh(profit + summary.total.runningExpenses)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>{sw.reports.profitRunning}</dt>
          <dd className="tabular-nums">−{formatTsh(summary.total.runningExpenses)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">{sw.reports.profitHow}</p>
    </section>
  );
}

/** Real profit from product costs, shown under the estimate (docs/11-stock-follow-ups.md). */
function WebRealProfit({ real }: { real: ApiRealProfit | undefined }) {
  if (!real || real.counted === 0) return null;
  return (
    <section aria-labelledby="web-real-profit" className="mt-3 rounded-[14px] bg-muted p-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="web-real-profit" className="text-sm font-bold text-foreground">
          {sw.reports.realProfit}
        </h3>
        <b
          className={cn(
            "text-lg font-bold tabular-nums",
            real.profit < 0 ? "text-expense" : "text-sale",
          )}
        >
          {real.profit < 0 ? "−" : ""}
          {formatTsh(Math.abs(real.profit))}
        </b>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {sw.reports.realProfitCounted(real.counted)}
        {real.leftOut > 0 && ` · ${sw.reports.realProfitLeftOut(real.leftOut)}`}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{sw.reports.realProfitHow}</p>
    </section>
  );
}
