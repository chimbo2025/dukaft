import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowDownLeft, Plus, Search } from "lucide-react";
import { BankSheet, EmptyState, Initials, Page, TabHeader } from "@/components/layout";
import { customerBalances, daySummary } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { CustomerForm } from "@/features/customers/CustomerForm";
import { sw } from "@/i18n/sw";
import { useLedger, useToday } from "@/store/ledger";

export const Route = createFileRoute("/customers/")({
  head: () => ({ meta: [{ title: `${sw.customers.title} — dukaLedger` }] }),
  component: Customers,
});

/** Customers and debts, drawn as the prototype's navy wallet home. */
function Customers() {
  const { customers, records } = useLedger();
  const { today } = useToday();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const balances = useMemo(() => customerBalances(records), [records]);
  const repaidToday = useMemo(() => daySummary(records, today).repayments, [records, today]);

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

  return (
    <Page>
      <TabHeader title={sw.customers.title} subtitle={sw.customers.subtitle} />

      {/* Total owed on a glass card (.pcard). */}
      <div className="bank-glass rounded-[20px] px-4 py-3.5">
        <p className="text-[13px] text-muted-foreground">{sw.customers.totalOwed}</p>
        <p className="mt-1 break-words text-[28px] font-extrabold leading-tight tabular-nums">
          {formatTsh(total)}
        </p>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{sw.home.debtors(owing.length)}</p>
      </div>

      {/* Two glass action tiles (.acts). */}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          aria-expanded={adding}
          className="bank-glass flex min-h-16 min-w-0 items-center gap-2.5 rounded-[18px] p-3.5 text-left text-[14.5px] font-bold"
        >
          <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20 min-[360px]:grid">
            <Plus className="h-[18px] w-[18px]" aria-hidden />
          </span>
          {sw.customers.add}
        </button>
        <div className="bank-glass flex min-h-16 min-w-0 items-center gap-2.5 rounded-[18px] p-3.5">
          <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20 min-[360px]:grid">
            <ArrowDownLeft className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <div className="min-w-0">
            <small className="block truncate text-[11.5px] font-medium text-muted-foreground">
              {sw.customers.repaidToday}
            </small>
            <span className="block break-words text-[14.5px] font-bold tabular-nums">
              {formatTsh(repaidToday)}
            </span>
          </div>
        </div>
      </div>

      {/* The light sheet with the list (.bs and .pr rows). */}
      <BankSheet>
        {adding && (
          <div className="mb-4">
            <CustomerForm
              onSaved={(c) => navigate({ to: "/customers/$id", params: { id: c.id } })}
            />
          </div>
        )}
        <div className="flex items-center justify-between text-[17px] font-bold">
          {sw.customers.listTitle}
          <span className="text-[13px] font-semibold text-muted-foreground">
            {sw.customers.title} {customers.length}
          </span>
        </div>
        <label className="mt-3 flex min-h-12 items-center gap-2.5 rounded-2xl bg-muted px-3.5">
          <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={sw.customers.searchPlaceholder}
            aria-label={sw.common.search}
            className="min-w-0 flex-1 bg-transparent py-2 text-base text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
        <div className="mb-0.5 mt-3 flex justify-between text-xs text-muted-foreground">
          <span>{sw.customers.title}</span>
          <span>{sw.customers.amountHeading}</span>
        </div>

        {list.length === 0 ? (
          <EmptyState>{customers.length ? sw.common.nothingFound : sw.customers.none}</EmptyState>
        ) : (
          list.map((c) => {
            const balance = balances.get(c.id) ?? 0;
            return (
              <div key={c.id} className="flex items-center gap-3 py-[9px]">
                <Link
                  to="/customers/$id"
                  params={{ id: c.id }}
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-3 active:opacity-80"
                >
                  <Initials name={c.name} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-sm font-bold">{c.name}</b>
                    <small className="block truncate text-[11.5px] text-muted-foreground">
                      {balance > 0
                        ? sw.customers.owesAmount(balance)
                        : (c.phone ?? sw.customers.clear)}
                    </small>
                  </span>
                  {balance <= 0 && (
                    <span className="shrink-0 text-sm font-bold text-sale">
                      {sw.customers.clear}
                    </span>
                  )}
                </Link>
                {balance > 0 && (
                  <Link
                    to="/add"
                    search={{ type: "repayment", customer: c.id }}
                    aria-label={`${sw.customers.pay}: ${c.name}`}
                    className="gold flex min-h-10 shrink-0 items-center rounded-xl px-3.5 text-xs font-bold"
                  >
                    {sw.customers.pay}
                  </Link>
                )}
              </div>
            );
          })
        )}
      </BankSheet>
    </Page>
  );
}
