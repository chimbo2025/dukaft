import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudUpload,
  MapPin,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import {
  AvatarStack,
  IconTile,
  Initials,
  Page,
  SectionTitle,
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
import { useCustomerMap, useLedger, useToday } from "@/store/ledger";

const HOME_CHIPS: RecordFilter[] = ["all", "sale", "debt", "expense", "household"];

/** Minutes left until 21:00 in Zanzibar, when most shops close. */
function minutesToClosing(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Dar_es_Salaam",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return Math.max(0, 21 * 60 - (get("hour") * 60 + get("minute")));
}

export function HomeScreen() {
  const { shop, records, ledger } = useLedger();
  const customers = useCustomerMap();
  const { today } = useToday();
  const [backupAge, setBackupAge] = useState<number | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [chip, setChip] = useState<RecordFilter>("all");

  // Read after hydration: days since the last backup and time left today.
  useEffect(() => {
    const last = lastBackupAt();
    setBackupAge(last ? Math.floor((Date.now() - Date.parse(last)) / 86_400_000) : -1);
    const tick = () => setLeft(minutesToClosing(new Date()));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  const view = useMemo(() => {
    const summary = daySummary(records, today);
    const balances = [...customerBalances(records).entries()].filter(([, b]) => b > 0);
    const active = records.filter((r) => r.voidedAt === undefined);
    const todays = active.filter((r) => r.businessDate === today);
    const creditNames = [
      ...new Set(
        todays
          .filter((r) => r.type === "sale" && r.customerId)
          .map((r) => (r.type === "sale" && r.customerId ? customers.get(r.customerId)?.name : "")),
      ),
    ].filter((n): n is string => !!n);
    return {
      summary,
      salesCount: todays.filter((r) => r.type === "sale").length,
      debt: balances.reduce((a, [, b]) => a + b, 0),
      debtors: balances
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => customers.get(id)?.name ?? "")
        .filter(Boolean),
      creditNames,
      cash: shop ? expectedCash(records, shop, today) : 0,
      closed: !!closingFor(records, today),
      active,
    };
  }, [records, customers, shop, today]);

  const latest = useMemo(
    () =>
      view.active
        .filter((r) => r.type !== "dayClosing" && matchesFilter(r, chip))
        .sort(byNewest)
        .slice(0, 5),
    [view.active, chip],
  );

  if (!shop) return null;
  const hours = left === null ? null : Math.floor(left / 60);
  const minutes = left === null ? null : left % 60;

  return (
    <Page className="pt-2">
      {/* Shop pill and bell (.loc and .bc). */}
      <header className="mt-1 flex items-center justify-between gap-3">
        <Link
          to="/settings"
          className="float flex min-w-0 items-center gap-2.5 rounded-full py-[5px] pl-[5px] pr-4"
        >
          <Initials name={shop.name} />
          <span className="min-w-0 text-left">
            <span className="flex items-center gap-0.5 text-[11.5px] text-muted-foreground">
              {sw.home.yourShop}
              <ChevronDown className="h-3 w-3" aria-hidden />
            </span>
            <span className="flex items-center gap-1 truncate text-[13px] font-bold text-foreground">
              <MapPin className="h-[13px] w-[13px] shrink-0" aria-hidden />
              <span className="truncate">{shop.location || shop.name}</span>
            </span>
          </span>
        </Link>
        <Link
          to="/closing"
          search={{}}
          aria-label={view.closed ? sw.home.dayClosed : sw.home.closeDay}
          className={headerButtonClass}
        >
          <Bell className="h-[18px] w-[18px]" aria-hidden />
          {!view.closed && (
            <i className="absolute right-[13px] top-[12px] h-2 w-2 rounded-full border-2 border-card bg-expense" />
          )}
        </Link>
      </header>

      {/* Reminder panel with search and chips inside (.remind). */}
      <section className="tint mt-4 rounded-[26px] p-3.5">
        <Link to="/closing" search={{}} className="mb-3.5 flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-primary">
            {view.closed ? (
              <Check className="h-[18px] w-[18px] text-sale" aria-hidden />
            ) : (
              <Clock className="h-[18px] w-[18px]" aria-hidden />
            )}
          </span>
          <span className="min-w-0">
            <b className="block text-sm font-bold text-foreground">
              {view.closed ? sw.home.dayClosed : sw.home.closeDay}
            </b>
            <small className="block truncate text-xs text-muted-foreground">
              {sw.home.drawer(view.cash)}
            </small>
          </span>
          {!view.closed && hours !== null && minutes !== null && (
            <span
              className="ml-auto flex items-center gap-1 font-bold tabular-nums text-foreground"
              aria-label={`${sw.home.timeLeft}: ${hours}:${String(minutes).padStart(2, "0")}`}
            >
              <span className="rounded-[7px] bg-card px-[7px] py-[3px]">{hours}</span>:
              <span className="rounded-[7px] bg-card px-[7px] py-[3px]">
                {Math.floor(minutes / 10)}
              </span>
              <span className="rounded-[7px] bg-card px-[7px] py-[3px]">{minutes % 10}</span>
            </span>
          )}
        </Link>

        <Link
          to="/records"
          search={{}}
          className="float flex w-full items-center gap-2.5 rounded-2xl py-1.5 pl-3.5 pr-1.5 text-muted-foreground"
        >
          <Search className="h-[18px] w-[18px] shrink-0" aria-hidden />
          <span className="flex-1 py-2 text-base">{sw.records.searchPlaceholder}</span>
          <span className="grid h-[38px] w-[38px] place-items-center rounded-xl bg-accent text-primary">
            <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
          </span>
        </Link>

        <div
          role="radiogroup"
          aria-label={sw.records.title}
          className="no-scrollbar -mx-3.5 mt-3.5 flex gap-2 overflow-x-auto px-3.5 pb-1"
        >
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
        <div className="sheet mt-4 flex items-center gap-3 rounded-[22px] p-3.5">
          <p className="min-w-0 flex-1 text-[13px] text-foreground">{sw.demo.banner}</p>
          <ConfirmDialog
            title={sw.demo.clearConfirmTitle}
            body={sw.demo.clearConfirmBody}
            confirmLabel={sw.common.confirm}
            onConfirm={() => ledger.replaceAll(emptyData())}
            trigger={
              <button
                type="button"
                className="gold min-h-10 shrink-0 rounded-xl px-3.5 text-xs font-bold"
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
        {sw.home.overview} 🚀
      </SectionTitle>

      {/* Today's figures as a sideways row of cards; the first one is "hot" (.rec, .rc). */}
      <div className="no-scrollbar -mx-[18px] flex snap-x snap-mandatory gap-3 overflow-x-auto px-[18px] pb-3">
        <Link to="/reports" className="hero w-[240px] shrink-0 snap-start rounded-3xl p-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/25">
              <ShoppingBag className="h-[18px] w-[18px]" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-sm">{sw.home.todaySales}</b>
              <span className="text-xs text-white/90">{sw.home.salesCount(view.salesCount)}</span>
            </div>
          </div>
          <p className="mb-0.5 mt-3 text-2xl font-extrabold tabular-nums">
            {formatTsh(view.summary.sales)}
          </p>
          <p className="text-[12.5px] text-white/90">
            {view.summary.creditGiven > 0 ? sw.home.creditToday(view.summary.creditGiven) : " "}
          </p>
          <div className="mt-3.5 flex items-center justify-between">
            <AvatarStack names={view.creditNames} more={Math.max(0, view.creditNames.length - 3)} />
            <span className="flex min-h-[38px] items-center gap-1 rounded-xl bg-white/20 px-3.5 text-[13px] font-semibold">
              {sw.nav.reports}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
        </Link>

        <FigureCard
          to="/records"
          icon={ArrowDownLeft}
          tone="sale"
          title={sw.home.moneyIn}
          value={formatTsh(moneyIn(view.summary))}
          sub={sw.common.today}
          action={sw.common.seeAll}
        />
        <FigureCard
          to="/records"
          icon={ArrowUpRight}
          tone="expense"
          title={sw.home.moneyOut}
          value={formatTsh(moneyOut(view.summary))}
          sub={sw.common.today}
          action={sw.common.seeAll}
        />
        <Link to="/customers" className="sheet w-[240px] shrink-0 snap-start rounded-3xl p-3.5">
          <div className="flex items-center gap-2.5">
            <IconTile icon={Users} tone={view.debt > 0 ? "deni" : "sale"} />
            <div className="min-w-0 flex-1">
              <b className="block text-sm text-foreground">
                {view.debt > 0 ? sw.home.debtsOwed : sw.home.noDebts}
              </b>
              <span className="text-xs text-muted-foreground">
                {view.debt > 0 ? sw.home.debtors(view.debtors.length) : sw.home.noDebtsHint}
              </span>
            </div>
          </div>
          <p className="mb-0.5 mt-3 text-2xl font-extrabold tabular-nums text-deni">
            {formatTsh(view.debt)}
          </p>
          <p className="text-[12.5px] text-muted-foreground">{sw.customers.totalOwed}</p>
          <div className="mt-3.5 flex items-center justify-between">
            <AvatarStack names={view.debtors} more={Math.max(0, view.debtors.length - 3)} />
            <span className="flex min-h-[38px] items-center gap-1 rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-primary">
              {sw.home.collect}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </div>
        </Link>
      </div>

      {!shop.demo &&
        backupAge !== null &&
        (backupAge < 0 || backupAge >= 7) &&
        records.length > 0 && (
          <Link to="/settings" className="sheet mt-2 flex items-center gap-3 rounded-[22px] p-3.5">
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
        <div className="sheet rounded-3xl px-4 py-10 text-center text-sm text-muted-foreground">
          {records.length === 0 ? sw.home.noRecords : sw.common.nothingFound}
        </div>
      ) : (
        <div className="space-y-3.5">
          {latest.map((r) => (
            <RecordCard key={r.id} record={r} variant="card" />
          ))}
        </div>
      )}
    </Page>
  );
}

function FigureCard({
  to,
  icon,
  tone,
  title,
  value,
  sub,
  action,
}: {
  to: "/records";
  icon: typeof ArrowDownLeft;
  tone: "sale" | "expense";
  title: string;
  value: string;
  sub: string;
  action: string;
}) {
  return (
    <Link to={to} search={{}} className="sheet w-[240px] shrink-0 snap-start rounded-3xl p-3.5">
      <div className="flex items-center gap-2.5">
        <IconTile icon={icon} tone={tone} />
        <div className="min-w-0 flex-1">
          <b className="block text-sm text-foreground">{title}</b>
          <span className="text-xs text-muted-foreground">{sub}</span>
        </div>
      </div>
      <p
        className={cn(
          "mb-0.5 mt-3 text-2xl font-extrabold tabular-nums",
          tone === "sale" ? "text-sale" : "text-expense",
        )}
      >
        {value}
      </p>
      <p className="text-[12.5px] text-muted-foreground">{" "}</p>
      <div className="mt-3.5 flex items-center justify-end">
        <span className="flex min-h-[38px] items-center gap-1 rounded-xl bg-accent px-3.5 text-[13px] font-semibold text-primary">
          {action}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
