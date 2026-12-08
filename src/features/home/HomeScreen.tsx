import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, Lock, Settings } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState, Page, SectionTitle, Stat } from "@/components/layout";
import { RecordCard } from "@/components/RecordCard";
import {
  closingFor,
  customerBalances,
  daySummary,
  expectedCash,
  moneyIn,
  moneyOut,
} from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { sw } from "@/i18n/sw";
import { lastBackupAt } from "@/storage/backup";
import { emptyData } from "@/storage/store";
import { useLedger, useToday } from "@/store/ledger";

export function HomeScreen() {
  const { shop, records, ledger } = useLedger();
  const { today } = useToday();
  const [backupAge, setBackupAge] = useState<number | null>(null);

  // Days since the last backup on this phone (-1 if never), read after hydration.
  useEffect(() => {
    const last = lastBackupAt();
    setBackupAge(last ? Math.floor((Date.now() - Date.parse(last)) / 86_400_000) : -1);
  }, []);

  const view = useMemo(() => {
    const summary = daySummary(records, today);
    const balances = [...customerBalances(records).values()].filter((b) => b > 0);
    const recent = [...records]
      .filter((r) => r.voidedAt === undefined)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 6);
    return {
      summary,
      debt: balances.reduce((a, b) => a + b, 0),
      debtors: balances.length,
      cash: shop ? expectedCash(records, shop, today) : 0,
      closed: !!closingFor(records, today),
      recent,
    };
  }, [records, shop, today]);

  if (!shop) return null;

  return (
    <Page>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-muted-foreground">{sw.home.greeting}</p>
          <h1 className="truncate text-2xl font-extrabold leading-tight text-foreground">
            {shop.name}
          </h1>
          {shop.location && <p className="text-sm text-muted-foreground">{shop.location}</p>}
        </div>
        <Link
          to="/settings"
          aria-label={sw.nav.settings}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-sm active:scale-95"
        >
          <Settings className="h-5 w-5" aria-hidden />
        </Link>
      </header>

      {shop.demo && (
        <div className="mt-4 rounded-3xl bg-deni-soft p-4">
          <p className="text-sm font-bold text-deni">{sw.demo.banner}</p>
          <ConfirmDialog
            title={sw.demo.clearConfirmTitle}
            body={sw.demo.clearConfirmBody}
            confirmLabel={sw.common.confirm}
            onConfirm={() => ledger.replaceAll(emptyData())}
            trigger={
              <button
                type="button"
                className="mt-2 min-h-12 w-full rounded-2xl bg-gold px-4 text-sm font-extrabold text-gold-foreground"
              >
                {sw.demo.clear}
              </button>
            }
          />
        </div>
      )}

      <section className="mt-5 rounded-[2rem] bg-primary p-5 text-primary-foreground shadow-sm">
        <p className="text-sm font-bold opacity-95">{sw.home.todaySales}</p>
        <p className="mt-1 text-4xl font-extrabold tabular-nums">{formatTsh(view.summary.sales)}</p>
        {view.summary.creditGiven > 0 && (
          <p className="mt-1 text-sm font-bold opacity-95">
            {sw.home.creditToday(view.summary.creditGiven)}
          </p>
        )}
      </section>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat label={sw.home.moneyIn} value={formatTsh(moneyIn(view.summary))} tone="sale" />
        <Stat label={sw.home.moneyOut} value={formatTsh(moneyOut(view.summary))} tone="expense" />
      </div>

      <Link
        to="/closing"
        search={{}}
        className="mt-3 flex items-center gap-3 rounded-3xl bg-card p-4 shadow-sm active:scale-[0.99]"
      >
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${view.closed ? "bg-sale-soft text-sale" : "bg-accent text-accent-foreground"}`}
        >
          {view.closed ? (
            <CheckCircle2 className="h-6 w-6" aria-hidden />
          ) : (
            <Lock className="h-6 w-6" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-muted-foreground">{sw.home.cashNow}</span>
          <span className="block text-xl font-extrabold tabular-nums text-foreground">
            {formatTsh(view.cash)}
          </span>
        </span>
        <span className="shrink-0 text-sm font-extrabold text-primary">
          {view.closed ? sw.home.dayClosed : sw.home.closeDay}
        </span>
      </Link>

      <Link
        to="/customers"
        className="mt-3 flex items-center justify-between gap-3 rounded-3xl bg-deni-soft p-4 active:scale-[0.99]"
      >
        <span>
          <span className="block text-sm font-bold text-deni">{sw.home.debtsOwed}</span>
          <span className="block text-sm text-deni">{sw.home.debtors(view.debtors)}</span>
        </span>
        <span className="text-xl font-extrabold tabular-nums text-deni">
          {formatTsh(view.debt)}
        </span>
      </Link>

      {!shop.demo &&
        backupAge !== null &&
        (backupAge < 0 || backupAge >= 7) &&
        records.length > 0 && (
          <Link
            to="/settings"
            className="mt-3 flex items-center justify-between gap-3 rounded-3xl border-2 border-dashed border-deni p-4"
          >
            <span className="text-sm font-bold text-foreground">
              {sw.home.backupReminder(backupAge)}
            </span>
            <span className="shrink-0 text-sm font-extrabold text-primary">
              {sw.home.backupNow}
            </span>
          </Link>
        )}

      <SectionTitle
        action={
          <Link
            to="/records"
            search={{}}
            className="flex min-h-12 items-center gap-1 text-sm font-extrabold text-primary"
          >
            {sw.common.seeAll}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      >
        {sw.home.recent}
      </SectionTitle>
      <div className="space-y-3">
        {view.recent.length === 0 ? (
          <EmptyState>{sw.home.noRecords}</EmptyState>
        ) : (
          view.recent.map((r) => <RecordCard key={r.id} record={r} />)
        )}
      </div>
    </Page>
  );
}
