import { createFileRoute, Link } from "@tanstack/react-router";
import { useLedger } from "@/store/ledger";
import { formatTsh, SHOP_LOCATION, SHOP_NAME, todayISO } from "@/data/entries";
import { EntryCard } from "@/components/EntryCard";
import { ThemeToggle } from "@/components/ThemeToggle";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "dukaLedger — Daily sales, expenses and deni" },
      {
        name: "description",
        content:
          "Track your duka's daily mauzo, matumizi and deni in one simple place, with clear reports.",
      },
      { property: "og:title", content: "dukaLedger — Daily sales, expenses and deni" },
      {
        property: "og:description",
        content: "A simple mobile ledger for duka owners in Zanzibar.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const { entries } = useLedger();
  const today = todayISO();
  const todays = entries.filter((e) => e.date === today);

  const sales = todays.filter((e) => e.type === "sale").reduce((s, e) => s + e.amount, 0);
  const expenses = todays.filter((e) => e.type === "expense").reduce((s, e) => s + e.amount, 0);
  const unpaidDeni = entries
    .filter((e) => e.type === "deni" && e.status === "unpaid")
    .reduce((s, e) => s + e.amount, 0);
  const profit = sales - expenses;

  const recent = [...entries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  return (
    <div className="px-4 pt-6">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-muted-foreground">Karibu</p>
          <h1 className="text-2xl font-extrabold leading-tight text-foreground">{SHOP_NAME}</h1>
          <p className="text-sm text-muted-foreground">{SHOP_LOCATION}</p>
        </div>
        <ThemeToggle />
      </header>

      <section className="mt-5 rounded-3xl bg-sale p-5 text-sale-foreground shadow-sm">
        <p className="text-sm font-bold opacity-90">Mauzo ya leo · Today's sales</p>
        <p className="mt-1 text-4xl font-extrabold">{formatTsh(sales)}</p>
      </section>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-card p-4 shadow-sm">
          <p className="text-xs font-bold text-muted-foreground">Matumizi · Expenses</p>
          <p className="mt-1 text-xl font-extrabold text-expense">{formatTsh(expenses)}</p>
        </div>
        <div className="rounded-2xl bg-card p-4 shadow-sm">
          <p className="text-xs font-bold text-muted-foreground">Faida · Profit</p>
          <p className={`mt-1 text-xl font-extrabold ${profit < 0 ? "text-expense" : "text-sale"}`}>
            {formatTsh(profit)}
          </p>
        </div>
      </div>

      <Link
        to="/records"
        search={{ type: "deni" }}
        className="mt-3 flex items-center justify-between rounded-2xl bg-deni-soft p-4"
      >
        <span className="text-sm font-bold text-deni">Deni bado · Unpaid debts</span>
        <span className="text-xl font-extrabold text-deni">{formatTsh(unpaidDeni)}</span>
      </Link>

      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-foreground">Recent entries</h2>
          <Link to="/records" className="text-sm font-bold text-primary">
            See all
          </Link>
        </div>
        <div className="mt-3 space-y-3">
          {recent.map((e) => (
            <EntryCard key={e.id} entry={e} />
          ))}
        </div>
      </section>
    </div>
  );
}
