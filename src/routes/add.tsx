import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Home,
  Receipt,
  ShoppingCart,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { EmptyState, Page, PageHeader } from "@/components/layout";
import type { LedgerRecord } from "@/domain/records";
import {
  ExpenseForm,
  HouseholdForm,
  OpeningDebtForm,
  RepaymentForm,
  SaleForm,
  TransferForm,
} from "@/features/add/forms";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useLedger } from "@/store/ledger";

const formTypes = ["sale", "repayment", "openingDebt", "expense", "household", "transfer"] as const;
type FormType = (typeof formTypes)[number];

type Search = { type?: FormType; customer?: string; replaces?: string; credit?: boolean };

const titles: Record<FormType, string> = {
  sale: sw.sale.title,
  repayment: sw.repayment.title,
  openingDebt: sw.openingDebt.title,
  expense: sw.expense.title,
  household: sw.household.title,
  transfer: sw.transfer.title,
};

const recordTypeToForm: Record<LedgerRecord["type"], FormType | null> = {
  sale: "sale",
  repayment: "repayment",
  openingDebt: "openingDebt",
  expense: "expense",
  withdrawal: "household",
  transfer: "transfer",
  dayClosing: null,
};

export const Route = createFileRoute("/add")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const type = formTypes.find((t) => t === s["type"]);
    const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
    const customer = str(s["customer"]);
    const replaces = str(s["replaces"]);
    return {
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
        <div className="mt-6 grid grid-cols-2 gap-3">
          {tiles.map(({ type: t, label, hint, icon: Icon, tone }, i) => {
            const featured = i === 0;
            return (
              <Link
                key={t}
                to="/add"
                search={{ type: t }}
                className={cn(
                  "relative flex min-h-36 flex-col justify-between overflow-hidden rounded-[1.75rem] p-4 active:scale-[0.99]",
                  featured ? "hero col-span-2 min-h-40" : "glass",
                )}
              >
                {featured && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-white/10"
                  />
                )}
                <span className="relative flex items-start justify-between gap-2">
                  <span
                    className={cn(
                      "grid h-12 w-12 place-items-center rounded-[14px]",
                      featured ? "bg-white/95 text-hero" : tone,
                    )}
                  >
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-full",
                      featured ? "bg-white/95 text-hero" : "bg-accent text-primary",
                    )}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </span>
                <span className="relative min-w-0">
                  <span
                    className={cn(
                      "mt-3 block text-base font-extrabold",
                      !featured && "text-foreground",
                    )}
                  >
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
    search.customer
      ? navigate({ to: "/customers/$id", params: { id: search.customer }, replace: true })
      : navigate({ to: "/", replace: true });
  const common = { customerId: search.customer, onDone };
  const r = replaces;

  return (
    <Page>
      <PageHeader title={replaces ? `${sw.records.correct}: ${titles[type]}` : titles[type]} back />
      <div key={search.replaces ?? `${type}-${search.customer ?? ""}`}>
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
        {type === "transfer" && (
          <TransferForm {...common} replaces={r?.type === "transfer" ? r : undefined} />
        )}
      </div>
    </Page>
  );
}
