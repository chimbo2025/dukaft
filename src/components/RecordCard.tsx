import { Link } from "@tanstack/react-router";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  House,
  Lock,
  Receipt,
  ShoppingBag,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { LedgerRecord } from "@/domain/records";
import { describeRecord } from "@/features/records/describe";
import { formatTime, relativeDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useCustomerMap, useToday } from "@/store/ledger";

const typeIcon: Record<LedgerRecord["type"], LucideIcon> = {
  sale: ShoppingBag,
  repayment: Wallet,
  openingDebt: BookOpen,
  expense: Receipt,
  withdrawal: House,
  transfer: ArrowLeftRight,
  dayClosing: Lock,
};

const tone = {
  sale: { amount: "text-sale", circle: "bg-sale-soft text-sale", arrow: ArrowDownLeft },
  expense: { amount: "text-expense", circle: "bg-expense-soft text-expense", arrow: ArrowUpRight },
  deni: { amount: "text-deni", circle: "bg-deni-soft text-deni", arrow: null },
  neutral: { amount: "text-foreground", circle: "bg-accent text-primary", arrow: null },
} as const;

/**
 * One record as a row: icon in a soft circle, title, detail line, and the
 * amount with a direction arrow, as in the banking reference. `card` stands
 * alone; `row` sits inside a sheet with other rows.
 */
export function RecordCard({
  record,
  showDate = true,
  variant = "card",
}: {
  record: LedgerRecord;
  showDate?: boolean;
  variant?: "card" | "row";
}) {
  const customers = useCustomerMap();
  const { today, yesterday } = useToday();
  const v = describeRecord(record, customers);
  const t = tone[v.tone];
  const Icon = typeIcon[record.type];
  const Arrow = t.arrow;
  const voided = record.voidedAt !== undefined;
  const when = showDate
    ? `${relativeDate(record.businessDate, today, yesterday)} · ${formatTime(record.createdAt)}`
    : formatTime(record.createdAt);

  return (
    <Link
      to="/records/$id"
      params={{ id: record.id }}
      className={cn(
        "flex items-center gap-3 active:scale-[0.99]",
        variant === "card" ? "glass rounded-3xl p-4" : "py-3",
        voided && "opacity-70",
      )}
    >
      <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-full", t.circle)}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "line-clamp-2 text-base font-extrabold leading-snug text-foreground",
            voided && "line-through",
          )}
        >
          {v.title}
        </p>
        <p className="text-sm text-muted-foreground">
          {/* The icon shows the type, so the label is only needed when there is no detail. */}
          {[v.detail || v.label, when].join(" · ")}
        </p>
        {voided && (
          <span className="mt-1 inline-block rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-secondary-foreground">
            {sw.records.voided}
          </span>
        )}
      </div>
      <div className={cn("flex shrink-0 items-center gap-1", t.amount)}>
        {Arrow && <Arrow className="h-4 w-4" aria-hidden />}
        <p className={cn("text-base font-extrabold tabular-nums", voided && "line-through")}>
          {v.amount}
        </p>
      </div>
    </Link>
  );
}
