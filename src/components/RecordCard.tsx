import { Link } from "@tanstack/react-router";
import type { LedgerRecord } from "@/domain/records";
import { describeRecord } from "@/features/records/describe";
import { recordIcon, toneLook } from "@/features/records/look";
import { formatTime, relativeDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useCustomerMap, useSupplierMap, useToday } from "@/store/ledger";

/**
 * One record as a row (.row): icon tile, then the title and amount on one
 * line and the detail and time on a full-width line below. `row` sits in a
 * list with other rows; `card` stands alone in its own bordered card.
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
  const suppliers = useSupplierMap();
  const { today, yesterday } = useToday();
  const v = describeRecord(record, customers, suppliers);
  const t = toneLook[v.tone];
  const Icon = recordIcon[record.type];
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
        "flex min-h-14 items-center gap-3 py-3 active:opacity-80",
        variant === "card" && "sheet rounded-[22px] px-4",
        voided && "opacity-70",
      )}
    >
      <span
        className={cn(
          "grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[14px]",
          t.circle,
        )}
      >
        <Icon className="h-[18px] w-[18px]" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <p
            className={cn(
              "min-w-0 flex-1 truncate text-[14.5px] font-bold text-foreground",
              voided && "line-through",
            )}
          >
            {v.title}
          </p>
          <p
            className={cn(
              "flex shrink-0 items-center gap-0.5 text-sm font-bold tabular-nums",
              t.amount,
              voided && "line-through",
            )}
          >
            {Arrow && <Arrow className="h-3.5 w-3.5 self-center" strokeWidth={2.6} aria-hidden />}
            {v.amount}
          </p>
        </div>
        <p className="truncate text-[12.5px] text-muted-foreground">
          {/* The icon shows the type, so the label is only needed when there is no detail. */}
          {voided && <span className="font-semibold text-expense">{sw.records.voided} · </span>}
          {[v.detail || v.label, when].join(" · ")}
        </p>
      </div>
    </Link>
  );
}
