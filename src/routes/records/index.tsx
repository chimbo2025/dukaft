import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Chips } from "@/components/form";
import { EmptyState, Page, PageHeader, Sheet } from "@/components/layout";
import { RecordCard } from "@/components/RecordCard";
import {
  byNewest,
  matchesFilter,
  parseRecordFilter,
  recordFilterLabels,
  recordFilters,
  type RecordFilter,
} from "@/features/records/filters";
import { searchText } from "@/features/records/describe";
import { relativeDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useCustomerMap, useLedger, useToday } from "@/store/ledger";

type Search = { type?: RecordFilter };

export const Route = createFileRoute("/records/")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const type = parseRecordFilter(search["type"]);
    return type === "all" ? {} : { type };
  },
  head: () => ({ meta: [{ title: `${sw.records.title} — dukaLedger` }] }),
  component: Records,
});

function Records() {
  const { records } = useLedger();
  const customers = useCustomerMap();
  const { today, yesterday } = useToday();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const filter = search.type ?? "all";
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [showVoided, setShowVoided] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const groups = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    const list = records
      .filter((r) => showVoided || r.voidedAt === undefined)
      .filter((r) => matchesFilter(r, filter))
      .filter((r) => (from ? r.businessDate >= from : true))
      .filter((r) => (to ? r.businessDate <= to : true))
      .filter((r) => !q || searchText(r, customers).includes(q))
      .sort(byNewest);
    const byDate = new Map<string, typeof list>();
    for (const r of list) byDate.set(r.businessDate, [...(byDate.get(r.businessDate) ?? []), r]);
    return [...byDate.entries()];
  }, [records, customers, filter, query, from, to, showVoided]);

  const count = groups.reduce((n, [, list]) => n + list.length, 0);
  const filtered = !!(query || from || to || showVoided || filter !== "all");

  return (
    <Page>
      <header className="mb-3 mt-2">
        <h1 className="text-2xl font-bold text-foreground">{sw.records.title}</h1>
        <p className="text-[13px] text-muted-foreground">{sw.records.subtitle}</p>
      </header>

      {/* Search bar with the filter square (.search and .sq). */}
      <label className="float flex w-full items-center gap-2.5 rounded-2xl py-1.5 pl-3.5 pr-1.5 text-muted-foreground focus-within:ring-2 focus-within:ring-ring/25">
        <Search className="h-[18px] w-[18px] shrink-0" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={sw.records.searchPlaceholder}
          aria-label={sw.common.search}
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          onClick={() => setShowFilters(true)}
          aria-label={sw.records.moreFilters}
          className={cn(
            "grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl",
            from || to || showVoided
              ? "bg-primary text-primary-foreground"
              : "bg-accent text-primary",
          )}
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
        </button>
      </label>

      <div className="mt-3.5">
        <Chips
          label={sw.records.title}
          options={recordFilters.map((f) => ({ value: f, label: recordFilterLabels[f] }))}
          value={filter}
          onChange={(type) => navigate({ search: type === "all" ? {} : { type }, replace: true })}
        />
      </div>

      <div className="mb-3 mt-5 flex items-center justify-between">
        <p className="text-base font-bold text-foreground">{sw.records.count(count)}</p>
        {filtered && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFrom("");
              setTo("");
              setShowVoided(false);
              navigate({ search: {}, replace: true });
            }}
            className="min-h-11 text-[13px] font-semibold text-primary"
          >
            {sw.records.clearFilters}
          </button>
        )}
      </div>

      <div className="space-y-5">
        {groups.length === 0 ? (
          <EmptyState title={sw.common.nothingFound}>{sw.records.searchPlaceholder}</EmptyState>
        ) : (
          groups.map(([date, list]) => (
            <section key={date}>
              <h2 className="mb-2 flex items-center justify-between px-1 text-[13px] font-semibold text-muted-foreground">
                {relativeDate(date, today, yesterday)}
                <span className="font-medium">{list.length}</span>
              </h2>
              <Sheet>
                {list.map((r) => (
                  <RecordCard key={r.id} record={r} showDate={false} variant="row" />
                ))}
              </Sheet>
            </section>
          ))
        )}
      </div>

      {/* Bottom sheet with a grab handle (#sheet .pan). */}
      {showFilters && (
        <div
          className="fixed inset-0 z-30 bg-[rgb(10_15_25/0.4)]"
          onClick={(e) => e.target === e.currentTarget && setShowFilters(false)}
          onKeyDown={(e) => e.key === "Escape" && setShowFilters(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={sw.records.filterTitle}
            className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-[28px] bg-card px-5 pb-[max(34px,env(safe-area-inset-bottom))] pt-3 text-foreground"
          >
            <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-border" />
            <h3 className="mb-1.5 text-lg font-bold">{sw.records.filterTitle}</h3>
            <p className="mb-2 mt-3.5 text-[13px] text-muted-foreground">
              {sw.records.moreFilters}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  [sw.common.from, from, setFrom],
                  [sw.common.to, to, setTo],
                ] as const
              ).map(([label, value, set]) => (
                <label
                  key={label}
                  className="rounded-[18px] border border-border px-3.5 py-2.5 text-[13px] text-muted-foreground"
                >
                  {label}
                  <input
                    type="date"
                    value={value}
                    max={today}
                    onChange={(e) => set(e.target.value)}
                    className="block min-h-8 w-full bg-transparent text-[14.5px] font-bold text-foreground outline-none"
                  />
                </label>
              ))}
            </div>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={showVoided}
                onClick={() => setShowVoided((v) => !v)}
                className={cn(
                  "min-h-10 rounded-full px-4 text-[13.5px] font-medium",
                  showVoided ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                )}
              >
                {sw.records.showVoided}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowFilters(false)}
              className="mt-5 min-h-[52px] w-full rounded-[18px] bg-primary text-[15px] font-bold text-primary-foreground"
            >
              {sw.records.showResults(count)}
            </button>
          </div>
        </div>
      )}
    </Page>
  );
}
