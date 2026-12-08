import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { EmptyState, Initials, Page, PageHeader } from "@/components/layout";
import { customerBalances } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { CustomerForm } from "@/features/customers/CustomerForm";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";

export const Route = createFileRoute("/customers/")({
  head: () => ({ meta: [{ title: `${sw.customers.title} — dukaLedger` }] }),
  component: Customers,
});

function Customers() {
  const { customers, records } = useLedger();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const balances = useMemo(() => customerBalances(records), [records]);

  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return customers
      .filter((c) => !q || c.name.toLocaleLowerCase().includes(q) || (c.phone ?? "").includes(q))
      .sort(
        (a, b) =>
          (balances.get(b.id) ?? 0) - (balances.get(a.id) ?? 0) || a.name.localeCompare(b.name),
      );
  }, [customers, balances, query]);

  const total = [...balances.values()].filter((b) => b > 0).reduce((a, b) => a + b, 0);

  return (
    <Page>
      <PageHeader
        title={sw.customers.title}
        subtitle={sw.customers.subtitle}
        action={
          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            aria-expanded={adding}
            aria-label={sw.customers.add}
            className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm active:scale-95"
          >
            <Plus className="h-6 w-6" aria-hidden />
          </button>
        }
      />

      {adding && (
        <div className="mt-4">
          <CustomerForm onSaved={(c) => navigate({ to: "/customers/$id", params: { id: c.id } })} />
        </div>
      )}

      <div className="mt-4 flex items-center justify-between rounded-3xl bg-deni-soft p-4">
        <span className="text-sm font-bold text-deni">{sw.customers.totalOwed}</span>
        <span className="text-xl font-extrabold tabular-nums text-deni">{formatTsh(total)}</span>
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={sw.customers.searchPlaceholder}
        aria-label={sw.common.search}
        className="mt-4 h-14 w-full rounded-full border border-border bg-card px-5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/25"
      />

      <ul className="mt-4 space-y-3">
        {list.length === 0 ? (
          <li>
            <EmptyState>{customers.length ? sw.common.nothingFound : sw.customers.none}</EmptyState>
          </li>
        ) : (
          list.map((c) => {
            const balance = balances.get(c.id) ?? 0;
            return (
              <li key={c.id}>
                <Link
                  to="/customers/$id"
                  params={{ id: c.id }}
                  className="flex min-h-16 items-center gap-3 rounded-3xl bg-card p-3 shadow-sm active:scale-[0.99]"
                >
                  <Initials name={c.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-extrabold text-foreground">{c.name}</p>
                    {c.phone && <p className="text-sm text-muted-foreground">{c.phone}</p>}
                  </div>
                  {balance > 0 ? (
                    <span className="shrink-0 rounded-full bg-deni-soft px-3 py-1 text-sm font-extrabold tabular-nums text-deni">
                      {formatTsh(balance)}
                    </span>
                  ) : (
                    <span className="shrink-0 text-sm font-bold text-muted-foreground">
                      {sw.customers.clear}
                    </span>
                  )}
                </Link>
              </li>
            );
          })
        )}
      </ul>
    </Page>
  );
}
