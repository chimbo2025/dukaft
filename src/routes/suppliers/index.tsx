import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { BankSheet, EmptyState, Initials, Page, PageHeader } from "@/components/layout";
import { supplierBalances } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { SupplierForm } from "@/features/suppliers/SupplierForm";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";
import { useSyncRole } from "@/sync/provider";

export const Route = createFileRoute("/suppliers/")({
  head: () => ({ meta: [{ title: `${sw.suppliers.title} — dukaLedger` }] }),
  component: Suppliers,
});

/** Suppliers and what the shop owes them, laid out like the customers list. */
function Suppliers() {
  const { suppliers, records } = useLedger();
  const navigate = useNavigate();
  // The server refuses an employee's suppliers, so the phone does not offer them.
  const allowed = useSyncRole() !== "employee";
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const balances = useMemo(() => supplierBalances(records), [records]);

  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return suppliers
      .filter((s) => !q || s.name.toLocaleLowerCase().includes(q) || (s.phone ?? "").includes(q))
      .sort(
        (a, b) =>
          (balances.get(b.id) ?? 0) - (balances.get(a.id) ?? 0) || a.name.localeCompare(b.name),
      );
  }, [suppliers, balances, query]);

  const total = [...balances.values()].filter((b) => b > 0).reduce((a, b) => a + b, 0);
  const owing = [...balances.values()].filter((b) => b > 0).length;

  return (
    <Page>
      <PageHeader title={sw.suppliers.title} subtitle={sw.suppliers.subtitle} back />
      {!allowed ? (
        <div className="mt-5">
          <EmptyState>{sw.web.roleNotAllowed}</EmptyState>
        </div>
      ) : (
        <>
          <div className="bank-glass rounded-[20px] px-4 py-3.5">
            <p className="text-[13px] text-muted-foreground">{sw.suppliers.totalOwed}</p>
            <p className="mt-1 break-words text-[28px] font-extrabold leading-tight tabular-nums">
              {formatTsh(total)}
            </p>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {sw.suppliers.title} {owing}
            </p>
          </div>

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
              {sw.suppliers.add}
            </button>
            <Link
              to="/add"
              search={{ type: "supplierPayment" }}
              className="bank-glass flex min-h-16 min-w-0 items-center gap-2.5 rounded-[18px] p-3.5 text-left text-[14.5px] font-bold"
            >
              <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-white/20 min-[360px]:grid">
                <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden />
              </span>
              {sw.suppliers.recordPayment}
            </Link>
          </div>

          <BankSheet>
            {adding && (
              <div className="mb-4">
                <SupplierForm
                  onSaved={(s) => navigate({ to: "/suppliers/$id", params: { id: s.id } })}
                />
              </div>
            )}
            <div className="flex items-center justify-between text-[17px] font-bold">
              {sw.suppliers.listTitle}
              <span className="text-[13px] font-semibold text-muted-foreground">
                {suppliers.length}
              </span>
            </div>
            <label className="mt-3 flex min-h-12 items-center gap-2.5 rounded-2xl bg-muted px-3.5">
              <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={sw.suppliers.searchPlaceholder}
                aria-label={sw.common.search}
                className="min-w-0 flex-1 bg-transparent py-2 text-base text-foreground outline-none placeholder:text-muted-foreground"
              />
            </label>

            {list.length === 0 ? (
              <EmptyState>
                {suppliers.length ? sw.common.nothingFound : sw.suppliers.none}
              </EmptyState>
            ) : (
              list.map((s) => {
                const balance = balances.get(s.id) ?? 0;
                return (
                  <div key={s.id} className="flex items-center gap-3 py-[9px]">
                    <Link
                      to="/suppliers/$id"
                      params={{ id: s.id }}
                      className="flex min-h-12 min-w-0 flex-1 items-center gap-3 active:opacity-80"
                    >
                      <Initials name={s.name} />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-sm font-bold">{s.name}</b>
                        <small className="block truncate text-[11.5px] text-muted-foreground">
                          {balance > 0
                            ? sw.suppliers.owedAmount(balance)
                            : (s.phone ?? sw.suppliers.clear)}
                        </small>
                      </span>
                      {balance <= 0 && (
                        <span className="shrink-0 text-sm font-bold text-sale">
                          {sw.suppliers.clear}
                        </span>
                      )}
                    </Link>
                    {balance > 0 && (
                      <Link
                        to="/add"
                        search={{ type: "supplierPayment", supplier: s.id }}
                        aria-label={`${sw.suppliers.pay}: ${s.name}`}
                        className="gold flex min-h-10 shrink-0 items-center rounded-xl px-3.5 text-xs font-bold"
                      >
                        {sw.suppliers.pay}
                      </Link>
                    )}
                  </div>
                );
              })
            )}
          </BankSheet>
        </>
      )}
    </Page>
  );
}
