import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  ChevronsRight,
  CloudUpload,
  Lock,
  MapPin,
  Search,
  Settings,
  Users,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Initials, Page, SectionTitle, Stat } from "@/components/layout";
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
      {/* Header: shop avatar and place on the left, settings on the right. */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Initials
            name={shop.name}
            className="brand h-12 w-12 text-base text-[color:var(--brand-foreground)]"
          />
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{sw.home.greeting}</p>
            <h1 className="truncate text-lg font-extrabold leading-tight text-foreground">
              {shop.name}
            </h1>
            {shop.location && (
              <p className="flex items-center gap-1 truncate text-sm text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {shop.location}
              </p>
            )}
          </div>
        </div>
        <Link
          to="/settings"
          aria-label={sw.nav.settings}
          className="glass grid h-12 w-12 shrink-0 place-items-center rounded-full text-foreground active:scale-95"
        >
          <Settings className="h-5 w-5" aria-hidden />
        </Link>
      </header>

      {shop.demo && (
        <div className="tint mt-5 rounded-3xl p-4">
          <p className="text-sm font-bold text-foreground">{sw.demo.banner}</p>
          <ConfirmDialog
            title={sw.demo.clearConfirmTitle}
            body={sw.demo.clearConfirmBody}
            confirmLabel={sw.common.confirm}
            onConfirm={() => ledger.replaceAll(emptyData())}
            trigger={
              <button
                type="button"
                className="mt-3 min-h-12 w-full rounded-full bg-gold px-4 text-sm font-extrabold text-gold-foreground shadow-sm"
              >
                {sw.demo.clear}
              </button>
            }
          />
        </div>
      )}

      {/* Search, as on the references' home screen; opens the records list. */}
      <Link
        to="/records"
        search={{}}
        className="glass mt-5 flex min-h-14 items-center gap-3 rounded-full px-5 text-base text-muted-foreground"
      >
        <Search className="h-5 w-5 shrink-0" aria-hidden />
        {sw.records.searchPlaceholder}
      </Link>

      {/* Highlight card: today's sales. */}
      <section className="hero relative mt-4 overflow-hidden rounded-[2rem] p-5">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-white/10"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-20 right-10 h-40 w-40 rounded-full bg-white/10"
        />
        <p className="relative text-sm font-bold">{sw.home.todaySales}</p>
        <p className="relative mt-1 text-[2.25rem] font-extrabold leading-tight tabular-nums tracking-tight">
          {formatTsh(view.summary.sales)}
        </p>
        <div className="relative mt-4 flex items-end justify-between gap-3">
          <p className="text-sm font-bold">
            {view.summary.creditGiven > 0 ? sw.home.creditToday(view.summary.creditGiven) : ""}
          </p>
          <Link
            to="/reports"
            className="flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-white/95 px-4 text-sm font-extrabold text-hero shadow-sm"
          >
            {sw.nav.reports}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat
          label={sw.home.moneyIn}
          value={formatTsh(moneyIn(view.summary))}
          tone="sale"
          icon={ArrowDownLeft}
        />
        <Stat
          label={sw.home.moneyOut}
          value={formatTsh(moneyOut(view.summary))}
          tone="expense"
          icon={ArrowUpRight}
        />
      </div>

      {/* Drawer cash and closing, styled like the references' reminder panel. */}
      <Link
        to="/closing"
        search={{}}
        className="tint mt-3 flex items-center gap-3 rounded-3xl p-4 active:scale-[0.99]"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-card text-primary shadow-sm">
          {view.closed ? (
            <CheckCircle2 className="h-6 w-6 text-sale" aria-hidden />
          ) : (
            <Lock className="h-5 w-5" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-muted-foreground">{sw.home.cashNow}</span>
          <span className="block text-lg font-extrabold tabular-nums text-foreground">
            {formatTsh(view.cash)}
          </span>
        </span>
        {view.closed ? (
          <span className="shrink-0 text-sm font-extrabold text-sale">{sw.home.dayClosed}</span>
        ) : (
          <span className="flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-primary px-4 text-sm font-extrabold text-primary-foreground shadow-sm">
            {sw.home.closeDay}
            <ChevronsRight className="h-4 w-4" aria-hidden />
          </span>
        )}
      </Link>

      {/* Debts: amber only when someone owes. */}
      <Link
        to="/customers"
        className="glass mt-3 flex items-center gap-3 rounded-3xl p-4 active:scale-[0.99]"
      >
        <span
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${view.debt > 0 ? "bg-deni-soft text-deni" : "bg-sale-soft text-sale"}`}
        >
          {view.debt > 0 ? (
            <Users className="h-5 w-5" aria-hidden />
          ) : (
            <CheckCircle2 className="h-5 w-5" aria-hidden />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold text-foreground">
            {view.debt > 0 ? sw.home.debtsOwed : sw.home.noDebts}
          </span>
          <span className="block text-sm text-muted-foreground">
            {view.debt > 0 ? sw.home.debtors(view.debtors) : sw.home.noDebtsHint}
          </span>
        </span>
        {view.debt > 0 && (
          <span className="shrink-0 text-lg font-extrabold tabular-nums text-deni">
            {formatTsh(view.debt)}
          </span>
        )}
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>

      {!shop.demo &&
        backupAge !== null &&
        (backupAge < 0 || backupAge >= 7) &&
        records.length > 0 && (
          <Link
            to="/settings"
            className="mt-3 flex items-center gap-3 rounded-3xl border border-dashed border-deni p-4"
          >
            <CloudUpload className="h-5 w-5 shrink-0 text-deni" aria-hidden />
            <span className="min-w-0 flex-1 text-sm text-foreground">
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
            className="flex min-h-12 items-center gap-0.5 text-sm font-bold text-primary"
          >
            {sw.common.seeAll}
            <ChevronsRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      >
        {sw.home.recent}
      </SectionTitle>

      {/* Recent records on one sheet: light in both modes, as in the banking app. */}
      <div className="surface-light sheet rounded-[2rem] px-4 py-1">
        {view.recent.length === 0 ? (
          <p className="px-2 py-10 text-center text-sm text-muted-foreground">
            {sw.home.noRecords}
          </p>
        ) : (
          <div className="divide-y divide-border">
            {view.recent.map((r) => (
              <RecordCard key={r.id} record={r} variant="row" />
            ))}
          </div>
        )}
      </div>
    </Page>
  );
}
