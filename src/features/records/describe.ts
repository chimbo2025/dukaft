import { closingDifference } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { unpaidAmount, type Customer, type LedgerRecord } from "@/domain/records";
import { recordLabel, sw } from "@/i18n/sw";

export type Tone = "sale" | "expense" | "deni" | "neutral";

export type RecordView = {
  label: string;
  title: string;
  detail?: string;
  amount: string;
  tone: Tone;
  chip: string;
};

const chips: Record<Tone, string> = {
  sale: "bg-sale-soft text-sale",
  expense: "bg-expense-soft text-expense",
  deni: "bg-deni-soft text-deni",
  neutral: "bg-secondary text-secondary-foreground",
};

/** How a record is shown in lists: label, main line, amount and colour. */
export function describeRecord(
  r: LedgerRecord,
  customers: Map<string, Customer>,
  suppliers: ReadonlyMap<string, { name: string }> = new Map(),
): RecordView {
  const name = (id: string | undefined) => (id ? (customers.get(id)?.name ?? "?") : undefined);
  const view = (tone: Tone, title: string, amount: string, detail?: string): RecordView => ({
    label: recordLabel(r),
    title,
    amount,
    tone,
    chip: chips[tone],
    ...(detail ? { detail } : {}),
  });

  switch (r.type) {
    case "sale": {
      const unpaid = unpaidAmount(r);
      const who = name(r.customerId);
      const detail = unpaid > 0 ? [who, sw.sale.unpaid(unpaid)].filter(Boolean).join(" · ") : who;
      return view(unpaid > 0 ? "deni" : "sale", r.description, `+${formatTsh(r.total)}`, detail);
    }
    case "openingDebt":
      return view("deni", name(r.customerId) ?? "", formatTsh(r.amount));
    case "repayment":
      return view(
        "sale",
        name(r.customerId) ?? "",
        `+${formatTsh(r.amount)}`,
        sw.methods[r.method],
      );
    case "expense": {
      const owed = r.owed ?? 0;
      const who = r.supplierId ? (suppliers.get(r.supplierId)?.name ?? "?") : undefined;
      const detail = [sw.methods[r.method], who, owed > 0 ? sw.expense.owed(owed) : undefined]
        .filter(Boolean)
        .join(" · ");
      return view("expense", r.description, `−${formatTsh(r.amount)}`, detail);
    }
    case "supplierPayment":
      return view(
        "expense",
        suppliers.get(r.supplierId)?.name ?? "?",
        `−${formatTsh(r.amount)}`,
        sw.methods[r.method],
      );
    case "withdrawal":
      return view(
        "expense",
        r.description,
        `−${formatTsh(r.amount)}`,
        r.form === "goods" ? sw.household.goods : sw.methods[r.method],
      );
    case "transfer":
      return view(
        "neutral",
        r.from === "cash" ? sw.transfer.cashToMobile : sw.transfer.mobileToCash,
        formatTsh(r.amount),
      );
    case "stockCount":
      return view(
        "neutral",
        sw.stockCount.title,
        String(r.counted),
        r.difference === 0
          ? sw.stockCount.same
          : r.difference > 0
            ? sw.stockCount.more(r.difference)
            : sw.stockCount.less(-r.difference),
      );
    case "dayClosing": {
      const diff = closingDifference(r);
      const detail =
        diff === 0 ? sw.closing.exact : diff > 0 ? sw.closing.extra(diff) : sw.closing.short(-diff);
      return view("neutral", sw.closing.counted, formatTsh(r.countedCash), detail);
    }
  }
}

/** Text a search box matches against. */
export function searchText(r: LedgerRecord, customers: Map<string, Customer>): string {
  const v = describeRecord(r, customers);
  return [v.label, v.title, v.detail ?? ""].join(" ").toLocaleLowerCase();
}
