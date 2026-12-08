import { formatTsh, type Entry } from "@/data/entries";
import { useLedger } from "@/store/ledger";

const styles = {
  sale: { chip: "bg-sale-soft text-sale", label: "Mauzo", sign: "+" },
  expense: { chip: "bg-expense-soft text-expense", label: "Matumizi", sign: "-" },
  deni: { chip: "bg-deni-soft text-deni", label: "Deni", sign: "" },
} as const;

export function EntryCard({ entry }: { entry: Entry }) {
  const { markPaid } = useLedger();
  const s = styles[entry.type];

  return (
    <div className="rounded-2xl bg-card p-4 shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <span
            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold ${s.chip}`}
          >
            {s.label}
          </span>
          <p className="mt-1.5 truncate text-base font-bold text-foreground">{entry.item}</p>
          <p className="truncate text-sm text-muted-foreground">
            {entry.customer ? `${entry.customer} · ` : ""}
            {entry.date}
          </p>
        </div>
        <p
          className={`shrink-0 text-lg font-extrabold ${
            entry.type === "sale"
              ? "text-sale"
              : entry.type === "expense"
                ? "text-expense"
                : "text-deni"
          }`}
        >
          {s.sign}
          {formatTsh(entry.amount)}
        </p>
      </div>

      {entry.type === "deni" &&
        (entry.status === "unpaid" ? (
          <button
            onClick={() => markPaid(entry.id)}
            className="mt-3 w-full rounded-xl bg-gold py-3 text-sm font-extrabold text-gold-foreground active:scale-[0.99]"
          >
            Mark as paid
          </button>
        ) : (
          <p className="mt-3 text-center text-sm font-bold text-sale">Imelipwa · Paid</p>
        ))}
    </div>
  );
}
