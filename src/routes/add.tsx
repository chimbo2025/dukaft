import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeftRight, Home, Receipt, ShoppingCart, Wallet, type LucideIcon } from "lucide-react";
import { EmptyState, Page, PageHeader } from "@/components/layout";
import type { LedgerRecord } from "@/domain/records";
import {
  CountForm,
  ExpenseForm,
  HouseholdForm,
  OpeningDebtForm,
  RepaymentForm,
  SaleForm,
  SupplierPaymentForm,
  TransferForm,
} from "@/features/add/forms";
import { DraftNotes } from "@/features/assistant/DraftNotes";
import { WordsBox, type WordsDraft } from "@/features/assistant/WordsBox";
import { sw } from "@/i18n/sw";
import { useSync } from "@/sync/provider";
import { cn } from "@/lib/utils";
import { useLedger } from "@/store/ledger";

const formTypes = [
  "sale",
  "repayment",
  "openingDebt",
  "expense",
  "household",
  "transfer",
  "count",
  "supplierPayment",
] as const;
type FormType = (typeof formTypes)[number];

type Search = {
  type?: FormType;
  customer?: string;
  supplier?: string;
  replaces?: string;
  credit?: boolean;
};

const titles: Record<FormType, string> = {
  sale: sw.sale.title,
  repayment: sw.repayment.title,
  openingDebt: sw.openingDebt.title,
  expense: sw.expense.title,
  household: sw.household.title,
  transfer: sw.transfer.title,
  count: sw.stockCount.title,
  supplierPayment: sw.suppliers.payTitle,
};

const recordTypeToForm: Record<LedgerRecord["type"], FormType | null> = {
  sale: "sale",
  repayment: "repayment",
  openingDebt: "openingDebt",
  expense: "expense",
  withdrawal: "household",
  transfer: "transfer",
  dayClosing: null,
  stockCount: "count",
  supplierPayment: "supplierPayment",
};

export const Route = createFileRoute("/add")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const type = formTypes.find((t) => t === s["type"]);
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    const customer = str(s["customer"]);
    const replaces = str(s["replaces"]);
    const supplier = str(s["supplier"]);
    return {
      ...(supplier ? { supplier } : {}),
      ...(type ? { type } : {}),
      ...(customer ? { customer } : {}),
      ...(replaces ? { replaces } : {}),
      ...(s["credit"] === true || s["credit"] === "true" ? { credit: true } : {}),
    };
  },
  head: () => ({ meta: [{ title: `${sw.add.title} — dukaLedger` }] }),
  component: AddScreen,
});

const tiles: { type: FormType; label: string; hint: string; icon: LucideIcon; tone: string }[] = [
  {
    type: "sale",
    label: sw.add.sale,
    hint: sw.add.saleHint,
    icon: ShoppingCart,
    tone: "bg-sale-soft text-sale",
  },
  {
    type: "repayment",
    label: sw.add.repayment,
    hint: sw.add.repaymentHint,
    icon: Wallet,
    tone: "bg-deni-soft text-deni",
  },
  {
    type: "expense",
    label: sw.add.expense,
    hint: sw.add.expenseHint,
    icon: Receipt,
    tone: "bg-expense-soft text-expense",
  },
  {
    type: "household",
    label: sw.add.household,
    hint: sw.add.householdHint,
    icon: Home,
    tone: "bg-expense-soft text-expense",
  },
  {
    type: "transfer",
    label: sw.add.transfer,
    hint: sw.add.transferHint,
    icon: ArrowLeftRight,
    tone: "bg-secondary text-secondary-foreground",
  },
];

function AddScreen() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { records } = useLedger();
  const { engine } = useSync();
  const [words, setWords] = useState<WordsDraft | null>(null);

  if (words) {
    const entry = words.answer.entry;
    const formType = entry.type ? recordTypeToForm[entry.type as LedgerRecord["type"]] : null;
    const done = () => {
      setWords(null);
      void navigate({ to: "/", replace: true });
    };
    const props = {
      prefill: entry as never,
      customerId: "customerId" in entry ? (entry.customerId as string | undefined) : undefined,
      onDone: done,
      onSaved: (saved: unknown) => {
        void engine.sendExample({
          text: words.text,
          reader: words.answer.reader,
          draft: entry,
          entry: saved,
        });
        done();
      },
    };
    return (
      <Page>
        <PageHeader title={formType ? titles[formType] : sw.assistant.title} back />
        <div className="mt-4">
          <DraftNotes text={words.text} answer={words.answer} />
        </div>
        {formType === "sale" && <SaleForm {...props} />}
        {formType === "repayment" && <RepaymentForm {...props} />}
        {formType === "expense" && <ExpenseForm {...props} />}
        {formType === "household" && <HouseholdForm {...props} />}
        {formType === "transfer" && <TransferForm {...props} />}
        {formType === "openingDebt" && <OpeningDebtForm {...props} />}
        <button
          type="button"
          onClick={() => setWords(null)}
          className="mt-3 min-h-12 w-full rounded-full bg-muted text-sm font-bold text-foreground"
        >
          {sw.assistant.again}
        </button>
      </Page>
    );
  }

  const replaces = search.replaces ? records.find((r) => r.id === search.replaces) : undefined;
  const type = replaces ? recordTypeToForm[replaces.type] : search.type;

  if (search.replaces && (!replaces || replaces.voidedAt !== undefined || !type)) {
    return (
      <Page>
        <PageHeader title={sw.records.correct} back />
        <div className="mt-5">
          <EmptyState>{sw.records.notFound}</EmptyState>
        </div>
      </Page>
    );
  }

  if (!type) {
    return (
      <Page>
        <PageHeader title={sw.add.title} subtitle={sw.add.subtitle} />
        <WordsBox onDraft={setWords} />
        <div className="mt-4 grid grid-cols-2 gap-3">
          {tiles.map(({ type: t, label, hint, icon: Icon, tone }, i) => {
            const featured = i === 0;
            return (
              <Link
                key={t}
                to="/add"
                search={{ type: t }}
                className={cn(
                  "flex min-w-0 flex-col justify-between gap-3 rounded-3xl p-4 active:scale-[0.99]",
                  featured ? "hero col-span-2" : "sheet",
                )}
              >
                <span className="flex items-start justify-between gap-2">
                  <span
                    className={cn(
                      "grid h-12 w-12 place-items-center rounded-[14px]",
                      featured ? "bg-white/95 text-hero" : tone,
                    )}
                  >
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-base font-bold", !featured && "text-foreground")}>
                    {label}
                  </span>
                  <span className={cn("block text-sm", featured ? "" : "text-muted-foreground")}>
                    {hint}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </Page>
    );
  }

  const onDone = () =>
    search.supplier
      ? navigate({ to: "/suppliers/$id", params: { id: search.supplier }, replace: true })
      : search.customer
        ? navigate({ to: "/customers/$id", params: { id: search.customer }, replace: true })
        : navigate({ to: "/", replace: true });
  const common = { customerId: search.customer, onDone };
  const r = replaces;

  return (
    <Page>
      <PageHeader title={replaces ? `${sw.records.correct}: ${titles[type]}` : titles[type]} back />
      <div key={search.replaces ?? `${type}-${search.customer ?? ""}-${search.supplier ?? ""}`}>
        {type === "sale" && (
          <SaleForm
            {...common}
            credit={search.credit ?? false}
            replaces={r?.type === "sale" ? r : undefined}
          />
        )}
        {type === "repayment" && (
          <RepaymentForm {...common} replaces={r?.type === "repayment" ? r : undefined} />
        )}
        {type === "openingDebt" && (
          <OpeningDebtForm {...common} replaces={r?.type === "openingDebt" ? r : undefined} />
        )}
        {type === "expense" && (
          <ExpenseForm {...common} replaces={r?.type === "expense" ? r : undefined} />
        )}
        {type === "household" && (
          <HouseholdForm {...common} replaces={r?.type === "withdrawal" ? r : undefined} />
        )}
        {type === "supplierPayment" && (
          <SupplierPaymentForm
            {...common}
            supplierId={search.supplier}
            replaces={r?.type === "supplierPayment" ? r : undefined}
          />
        )}
        {type === "count" && (
          <CountForm {...common} replaces={r?.type === "stockCount" ? r : undefined} />
        )}
        {type === "transfer" && (
          <TransferForm {...common} replaces={r?.type === "transfer" ? r : undefined} />
        )}
      </div>
    </Page>
  );
}
