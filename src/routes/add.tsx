import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useLedger } from "@/store/ledger";
import { todayISO, type EntryType } from "@/data/entries";

export const Route = createFileRoute("/add")({
  head: () => ({
    meta: [
      { title: "Add Entry — dukaLedger" },
      { name: "description", content: "Record a new sale, expense or customer debt in seconds." },
      { property: "og:title", content: "Add Entry — dukaLedger" },
      { property: "og:description", content: "Record a new mauzo, matumizi or deni entry." },
    ],
  }),
  component: AddEntry,
});

const types: { key: EntryType; label: string; active: string }[] = [
  { key: "sale", label: "Mauzo", active: "bg-sale text-primary-foreground" },
  { key: "expense", label: "Matumizi", active: "bg-expense text-primary-foreground" },
  { key: "deni", label: "Deni", active: "bg-deni text-primary-foreground" },
];

function AddEntry() {
  const { addEntry } = useLedger();
  const navigate = useNavigate();

  const [type, setType] = useState<EntryType>("sale");
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [customer, setCustomer] = useState("");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!item.trim() || !value || value <= 0) {
      setError("Please write the item and an amount.");
      return;
    }
    if (type === "deni" && !customer.trim()) {
      setError("Please write the customer name for deni.");
      return;
    }
    addEntry({
      type,
      item: item.trim(),
      amount: value,
      ...(type === "deni" ? { customer: customer.trim() } : {}),
      date,
      status: type === "deni" ? "unpaid" : "paid",
    });

    navigate({ to: "/" });
  }

  const inputClass =
    "mt-1 w-full rounded-2xl border border-border bg-card px-4 py-4 text-lg font-bold outline-none focus:border-sale";

  return (
    <form onSubmit={submit} className="px-4 pt-6">
      <h1 className="text-2xl font-extrabold text-foreground">Add Entry</h1>
      <p className="text-sm text-muted-foreground">Weka kumbukumbu mpya</p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {types.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setType(t.key)}
            className={`rounded-2xl py-4 text-base font-extrabold ${
              type === t.key ? t.active : "bg-card text-muted-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <label className="mt-4 block text-sm font-bold text-muted-foreground">
        Item / Kitu
        <input
          value={item}
          onChange={(e) => setItem(e.target.value)}
          placeholder="Mchele 2kg"
          className={inputClass}
        />
      </label>

      <label className="mt-4 block text-sm font-bold text-muted-foreground">
        Amount (TSh)
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
          inputMode="numeric"
          placeholder="6400"
          className={inputClass}
        />
      </label>

      {type === "deni" && (
        <label className="mt-4 block text-sm font-bold text-muted-foreground">
          Customer / Mteja
          <input
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            placeholder="Bi Zainab"
            className={inputClass}
          />
        </label>
      )}

      <label className="mt-4 block text-sm font-bold text-muted-foreground">
        Date / Tarehe
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
      </label>

      {error && <p className="mt-3 text-sm font-bold text-expense">{error}</p>}

      <button
        type="submit"
        className="mt-6 w-full rounded-2xl bg-sale py-5 text-lg font-extrabold text-primary-foreground active:scale-[0.99]"
      >
        Save entry
      </button>
    </form>
  );
}
