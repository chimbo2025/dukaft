import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useLedger } from "@/store/ledger";
import { EntryCard } from "@/components/EntryCard";
import type { EntryType } from "@/data/entries";

type Search = { type?: EntryType | "all" };

export const Route = createFileRoute("/records")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    type: (search["type"] as Search["type"]) ?? "all",
  }),
  head: () => ({
    meta: [
      { title: "Records — dukaLedger" },
      {
        name: "description",
        content: "Search and filter every sale, expense and deni in your duka.",
      },
      { property: "og:title", content: "Records — dukaLedger" },
      { property: "og:description", content: "Your full duka ledger with search and filters." },
    ],
  }),
  component: Records,
});

const filters: { key: EntryType | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "sale", label: "Mauzo" },
  { key: "expense", label: "Matumizi" },
  { key: "deni", label: "Deni" },
];

function Records() {
  const { entries } = useLedger();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const type = search.type ?? "all";

  const list = entries
    .filter((e) => (type === "all" ? true : e.type === type))
    .filter((e) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return e.item.toLowerCase().includes(q) || (e.customer ?? "").toLowerCase().includes(q);
    })
    .filter((e) => (from ? e.date >= from : true))
    .filter((e) => (to ? e.date <= to : true))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-extrabold text-foreground">Records</h1>
      <p className="text-sm text-muted-foreground">Kumbukumbu zote za duka</p>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search item or customer…"
        className="mt-4 w-full rounded-2xl border border-border bg-card px-4 py-3.5 text-base outline-none focus:border-primary"
      />

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => navigate({ search: { type: f.key } })}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-extrabold ${
              type === f.key
                ? "bg-primary text-primary-foreground"
                : "bg-card text-muted-foreground"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="rounded-2xl bg-card px-3 py-2 text-xs font-bold text-muted-foreground">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-full bg-transparent text-sm font-bold text-foreground outline-none"
          />
        </label>
        <label className="rounded-2xl bg-card px-3 py-2 text-xs font-bold text-muted-foreground">
          To
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full bg-transparent text-sm font-bold text-foreground outline-none"
          />
        </label>
      </div>

      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <p className="py-10 text-center text-sm font-bold text-muted-foreground">
            Hakuna kitu · Nothing found
          </p>
        ) : (
          list.map((e) => <EntryCard key={e.id} entry={e} />)
        )}
      </div>
    </div>
  );
}
