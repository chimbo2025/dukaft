import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  CloudUpload,
  Lock,
  MapPin,
  Search,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  IconTile,
  Initials,
  Page,
  SectionTitle,
  Sheet,
  headerButtonClass,
  seeAllClass,
} from "@/components/layout";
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
import {
  byNewest,
  matchesFilter,
  recordFilterLabels,
  type RecordFilter,
} from "@/features/records/filters";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { lastBackupAt } from "@/storage/backup";
import { emptyData } from "@/storage/store";
import { useLedger, useToday } from "@/store/ledger";

const HOME_CHIPS: RecordFilter[] = ["all", "sale", "debt", "expense", "household"];

export function HomeScreen() {
  const { shop, records, ledger } = useLedger();
  const { today } = useToday();
  const [backupAge, setBackupAge] = useState<number | null>(null);
  const [chip, setChip] = useState<RecordFilter>("all");

  // Days since the last backup on this phone (-1 if never), read after hydration.
  useEffect(() => {
    const last = lastBackupAt();
    setBackupAge(last ? Math.floor((Date.now() - Date.parse(last)) / 86_400_000) : -1);
  }, []);

  const view = useMemo(() => {
    const summary = daySummary(records, today);
    const balances = [...customerBalances(records).entries()].filter(([, b]) => b > 0);
    const active = records.filter((r) => r.voidedAt === undefined);
    const todays = active.filter((r) => r.businessDate === today);
    return {
      summary,
      salesCount: todays.filter((r) => r.type === "sale").length,
      debt: balances.reduce((a, [, b]) => a + b, 0),
      debtors: balances.length,
      cash: shop ? expectedCash(records, shop, today) : 0,
      closed: !!closingFor(records, today),
      active,
    };
  }, [records, shop, today]);

  const latest = useMemo(
    () =>
      view.active
        .filter((r) => r.type !== "dayClosing" && matchesFilter(r, chip))
        .sort(byNewest)
        .slice(0, 5),
    [view.active, chip],
  );

  if (!shop) return null;

  return (
    <Page className="pt-2">
      {/* Shop pill and settings button (.loc and .bc). */}
      <header className="mt-1 flex items-center justify-between gap-3">
        <div className="float flex min-w-0 items-center gap-2.5 rounded-full py-[5px] pl-[5px] pr-4">
          <Initials name={shop.name} />
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-bold text-foreground">
              {shop.name}
            </span>
            {shop.location && (
              <span className="flex items-center gap-1 text-[11.5px] text-muted-foreground">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                <span className="truncate">{shop.location}</span>
              </span>
            )}
          </span>
        </div>
        <Link to="/settings" aria-label={sw.nav.settings} className={headerButtonClass}>
          <Settings className="h-[18px] w-[18px]" aria-hidden />
        </Link>
      </header>

      {/* Drawer cash and closing, with search and filters (.remind). */}
      <section className="tint mt-4 rounded-[26px] p-3.5">
        <div className="mb-3.5 flex items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card text-primary">
            {view.closed ? (
              <Check className="h-[18px] w-[18px] text-sale" aria-hidden />
            ) : (
              <Lock className="h-[18px] w-[18px]" aria-hidden />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <small className="block truncate text-xs text-muted-foreground">
              {sw.home.drawerCash}
            </small>
            <b className="block truncate text-base font-bold tabular-nums text-foreground">
              {formatTsh(view.cash)}
            </b>
          </span>
          {view.closed ? (
            <span className="shrink-0 text-[13px] font-semibold text-sale">
              {sw.home.dayClosed}
            </span>
          ) : (
            <Link
              to="/closing"
              search={{}}
              className="flex min-h-10 shrink-0 items-center rounded-full bg-primary px-4 text-[13px] font-semibold text-primary-foreground"
            >
              {sw.home.closeDay}
            </Link>
          )}
        </div>

        <Link
          to="/records"
          search={{}}
          className="float flex w-full items-center gap-2.5 rounded-2xl py-1.5 pl-3.5 pr-1.5 text-muted-foreground"
        >
          <Search className="h-[18px] w-[18px] shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate py-2 text-[15px]">
            {sw.records.searchPlaceholder}
          </span>
          <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl bg-accent text-primary">
            <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
          </span>
        </Link>

        <div role="radiogroup" aria-label={sw.home.recent} className="mt-3.5 flex flex-wrap gap-2">
          {HOME_CHIPS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={chip === c}
              onClick={() => setChip(c)}
              className={cn(
                "min-h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[13.5px] font-medium",
                chip === c
                  ? "bg-primary text-primary-foreground shadow-[0_6px_16px_rgb(58_167_224/0.3)]"
                  : "bg-muted text-foreground",
              )}
            >
              {recordFilterLabels[c]}
            </button>
          ))}
        </div>
      </section>

      {shop.demo && (
        <div className="sheet mt-4 rounded-[22px] p-3.5">
          <p className="text-[13px] text-foreground">{sw.demo.banner}</p>
          <ConfirmDialog
            title={sw.demo.clearConfirmTitle}
            body={sw.demo.clearConfirmBody}
            confirmLabel={sw.common.confirm}
            onConfirm={() => ledger.replaceAll(emptyData())}
            trigger={
              <button
                type="button"
                className="gold mt-2.5 min-h-11 w-full rounded-xl px-3.5 text-[13px] font-bold"
              >
                {sw.demo.clear}
              </button>
            }
          />
        </div>
      )}

      <SectionTitle
        action={
          <Link to="/reports" className={seeAllClass}>
            {sw.nav.reports}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      >
        {sw.home.overview}
      </SectionTitle>

      {/* Today's figures: the sales card leads, the rest share a grid. */}
      <div className="grid grid-cols-2 gap-3">
        <Link to="/reports" className="hero col-span-2 rounded-3xl p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/25">
              <ShoppingBag className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <b className="min-w-0 flex-1 truncate text-[15px] font-bold">{sw.home.todaySales}</b>
            <span className="shrink-0 text-[13px] font-semibold">
              {sw.home.salesCount(view.salesCount)}
            </span>
          </div>
          <p className="mt-3 text-[28px] font-extrabold leading-tight tabular-nums">
            {formatTsh(view.summary.sales)}
          </p>
          {view.summary.creditGiven > 0 && (
            <p className="mt-0.5 text-[13px] font-semibold">
              {sw.home.creditToday(view.summary.creditGiven)}
            </p>
          )}
        </Link>

        <Figure
          icon={ArrowDownLeft}
          tone="sale"
          label={sw.home.moneyIn}
          value={formatTsh(moneyIn(view.summary))}
        />
        <Figure
          icon={ArrowUpRight}
          tone="expense"
          label={sw.home.moneyOut}
          value={formatTsh(moneyOut(view.summary))}
        />

        <Link
          to="/customers"
          className="sheet col-span-2 flex items-center gap-3 rounded-[22px] p-3.5"
        >
          <IconTile icon={Users} tone={view.debt > 0 ? "deni" : "sale"} />
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[14.5px] font-bold text-foreground">
              {view.debt > 0 ? sw.home.debtsOwed : sw.home.noDebts}
            </b>
            <small className="block truncate text-[12.5px] text-muted-foreground">
              {view.debt > 0 ? sw.home.debtors(view.debtors) : sw.home.noDebtsHint}
            </small>
          </span>
          {view.debt > 0 && (
            <span className="shrink-0 text-[15px] font-bold tabular-nums text-deni">
              {formatTsh(view.debt)}
            </span>
          )}
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      </div>

      {!shop.demo &&
        backupAge !== null &&
        (backupAge < 0 || backupAge >= 7) &&
        records.length > 0 && (
          <Link to="/settings" className="sheet mt-3 flex items-center gap-3 rounded-[22px] p-3.5">
            <IconTile icon={CloudUpload} tone="deni" />
            <span className="min-w-0 flex-1 text-[13px] text-foreground">
              {sw.home.backupReminder(backupAge)}
            </span>
            <span className="shrink-0 text-[13px] font-semibold text-primary">
              {sw.home.backupNow}
            </span>
          </Link>
        )}

      <SectionTitle
        action={
          <Link to="/records" search={chip === "all" ? {} : { type: chip }} className={seeAllClass}>
            {sw.common.seeAll}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        }
      >
        {sw.home.recent}
      </SectionTitle>

      {latest.length === 0 ? (
        <div className="sheet rounded-[22px] px-4 py-10 text-center text-sm text-muted-foreground">
          {records.length === 0 ? sw.home.noRecords : sw.common.nothingFound}
        </div>
      ) : (
        <Sheet>
          {latest.map((r) => (
            <RecordCard key={r.id} record={r} variant="row" />
          ))}
        </Sheet>
      )}
    </Page>
  );
}

/** A small figure tile (.stats). */
function Figure({
  icon,
  tone,
  label,
  value,
}: {
  icon: typeof ArrowDownLeft;
  tone: "sale" | "expense";
  label: string;
  value: string;
}) {
  return (
    <div className="sheet min-w-0 rounded-[22px] p-3.5">
      <IconTile icon={icon} tone={tone} />
      <p className="mt-2.5 truncate text-xs text-muted-foreground">{label}</p>
      <p
        className={cn(
          "break-words text-base font-bold leading-tight tabular-nums",
          tone === "sale" ? "text-sale" : "text-expense",
        )}
      >
        {value}
      </p>
    </div>
  );
}
