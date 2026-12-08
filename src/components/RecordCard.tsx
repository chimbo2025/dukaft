import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { LedgerRecord } from "@/domain/records";
import { describeRecord } from "@/features/records/describe";
import { formatTime, relativeDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useCustomerMap, useToday } from "@/store/ledger";

const amountColor = {
  sale: "text-sale",
  expense: "text-expense",
  deni: "text-deni",
  neutral: "text-foreground",
} as const;

export function RecordCard({
  record,
  showDate = true,
}: {
  record: LedgerRecord;
  showDate?: boolean;
}) {
  const customers = useCustomerMap();
  const { today, yesterday } = useToday();
  const v = describeRecord(record, customers);
  const voided = record.voidedAt !== undefined;
  const when = showDate
    ? `${relativeDate(record.businessDate, today, yesterday)} · ${formatTime(record.createdAt)}`
    : formatTime(record.createdAt);

  return (
    <Link
      to="/records/$id"
      params={{ id: record.id }}
      className={cn(
        "flex items-center gap-3 rounded-3xl bg-card p-4 shadow-sm active:scale-[0.99]",
        voided && "opacity-70",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-extrabold", v.chip)}>
            {v.label}
          </span>
          {voided && (
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-extrabold text-secondary-foreground">
              {sw.records.voided}
            </span>
          )}
        </div>
        <p
          className={cn(
            "mt-1.5 truncate text-base font-bold text-foreground",
            voided && "line-through",
          )}
        >
          {v.title}
        </p>
        <p className="text-sm text-muted-foreground">
          {[v.detail, when].filter(Boolean).join(" · ")}
        </p>
      </div>
      <p
        className={cn(
          "shrink-0 text-lg font-extrabold tabular-nums",
          amountColor[v.tone],
          voided && "line-through",
        )}
      >
        {v.amount}
      </p>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
