import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { EmptyState, Initials, Page, PageHeader, Sheet } from "@/components/layout";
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

  const owing = [...balances.values()].filter((b) => b > 0);
  const total = owing.reduce((a, b) => a + b, 0);
  const debtors = owing.length;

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
            className="brand grid h-12 w-12 place-items-center rounded-full active:scale-95"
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

      <section className="hero relative mt-5 overflow-hidden rounded-[2rem] p-5">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-white/10"
        />
        <p className="relative text-sm font-bold">{sw.customers.totalOwed}</p>
        <p className="relative mt-1 text-[2rem] font-extrabold leading-tight tabular-nums tracking-tight">
          {formatTsh(total)}
        </p>
        <p className="relative mt-2 text-sm">{sw.home.debtors(debtors)}</p>
      </section>

      <div className="glass mt-4 flex h-14 items-center gap-3 rounded-full px-5 focus-within:ring-2 focus-within:ring-primary/25">
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={sw.customers.searchPlaceholder}
          aria-label={sw.common.search}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/80"
        />
      </div>

      <div className="mt-5 flex items-center justify-between px-1">
        <h2 className="text-base font-extrabold text-foreground">{sw.customers.listTitle}</h2>
        <span className="text-sm text-muted-foreground">{sw.customers.amountHeading}</span>
      </div>

      <div className="mt-2">
        {list.length === 0 ? (
          <EmptyState>{customers.length ? sw.common.nothingFound : sw.customers.none}</EmptyState>
        ) : (
          <Sheet>
            {list.map((c) => {
              const balance = balances.get(c.id) ?? 0;
              return (
                <div key={c.id} className="flex min-h-[4.5rem] items-center gap-3 py-2">
                  <Link
                    to="/customers/$id"
                    params={{ id: c.id }}
                    className="flex min-w-0 flex-1 items-center gap-3 active:opacity-80"
                  >
                    <Initials name={c.name} className="h-12 w-12" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-extrabold text-foreground">
                        {c.name}
                      </span>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground">
                        {balance > 0 && (
                          <ArrowUpRight className="h-3.5 w-3.5 text-deni" aria-hidden />
                        )}
                        {balance > 0 ? sw.customers.owes : (c.phone ?? sw.customers.clear)}
                      </span>
                    </span>
                    {balance > 0 && (
                      <span className="shrink-0 text-base font-extrabold tabular-nums text-deni">
                        {formatTsh(balance)}
                      </span>
                    )}
                  </Link>
                  {balance > 0 && (
                    <Link
                      to="/add"
                      search={{ type: "repayment", customer: c.id }}
                      aria-label={`${sw.customers.pay}: ${c.name}`}
                      className="flex min-h-11 shrink-0 items-center rounded-full bg-gold px-4 text-sm font-extrabold text-gold-foreground shadow-sm"
                    >
                      {sw.customers.pay}
                    </Link>
                  )}
                </div>
              );
            })}
          </Sheet>
        )}
      </div>
    </Page>
  );
}
