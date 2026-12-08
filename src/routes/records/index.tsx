import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Chips } from "@/components/form";
import { EmptyState, Page, PageHeader } from "@/components/layout";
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

  return (
    <Page>
      <PageHeader title={sw.records.title} subtitle={sw.records.subtitle} />

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={sw.records.searchPlaceholder}
        aria-label={sw.common.search}
        className="mt-4 h-14 w-full rounded-full border border-border bg-card px-5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
      />

      <div className="mt-3">
        <Chips
          label={sw.records.title}
          options={recordFilters.map((f) => ({ value: f, label: recordFilterLabels[f] }))}
          value={filter}
          onChange={(type) => navigate({ search: type === "all" ? {} : { type }, replace: true })}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(
          [
            [sw.common.from, from, setFrom],
            [sw.common.to, to, setTo],
          ] as const
        ).map(([label, value, set]) => (
          <label
            key={label}
            className="rounded-2xl bg-card px-3 py-2 text-sm font-bold text-muted-foreground shadow-sm"
          >
            {label}
            <input
              type="date"
              value={value}
              max={today}
              onChange={(e) => set(e.target.value)}
              className="block min-h-8 w-full bg-transparent text-base font-bold text-foreground outline-none"
            />
          </label>
        ))}
      </div>

      <label className="mt-3 flex min-h-12 items-center gap-3 text-sm font-bold text-muted-foreground">
        <input
          type="checkbox"
          checked={showVoided}
          onChange={(e) => setShowVoided(e.target.checked)}
          className="h-5 w-5 accent-[var(--primary)]"
        />
        {sw.records.showVoided}
      </label>

      <div className="mt-2 space-y-5">
        {groups.length === 0 ? (
          <EmptyState>{sw.common.nothingFound}</EmptyState>
        ) : (
          groups.map(([date, list]) => (
            <section key={date}>
              <h2 className="mb-2 text-sm font-extrabold text-muted-foreground">
                {relativeDate(date, today, yesterday)}
              </h2>
              <div className="space-y-3">
                {list.map((r) => (
                  <RecordCard key={r.id} record={r} showDate={false} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </Page>
  );
}
