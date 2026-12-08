import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { LedgerRecord } from "@/domain/records";
import { describeRecord } from "@/features/records/describe";
import { recordIcon, toneLook } from "@/features/records/look";
import { formatTime, relativeDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useCustomerMap, useToday } from "@/store/ledger";

/**
 * One record. `card` is the prototype's list card (.jc) with a corner link;
 * `row` sits inside a sheet with other rows (.row): icon tile, title, detail
 * line, and the amount with a direction arrow.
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
  const t = toneLook[v.tone];
  const Icon = recordIcon[record.type];
  const Arrow = t.arrow;
  const voided = record.voidedAt !== undefined;
  const when = showDate
    ? `${relativeDate(record.businessDate, today, yesterday)} · ${formatTime(record.createdAt)}`
    : formatTime(record.createdAt);

  const amount = (
    <div className={cn("flex shrink-0 items-center gap-1", t.amount)}>
      {Arrow && <Arrow className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden />}
      <p className={cn("text-sm font-bold tabular-nums", voided && "line-through")}>{v.amount}</p>
    </div>
  );
  const icon = (
    <span
      className={cn("grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[14px]", t.circle)}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden />
    </span>
  );

  if (variant === "card") {
    // The prototype's list card (.jc): head row, pills, and a corner link.
    return (
      <Link
        to="/records/$id"
        params={{ id: record.id }}
        className={cn(
          "sheet block overflow-hidden rounded-3xl active:scale-[0.985]",
          voided && "opacity-70",
        )}
      >
        <div className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-3.5">
          {icon}
          <div className="min-w-0 flex-1">
            <p
              className={cn(
                "truncate text-[15.5px] font-bold text-foreground",
                voided && "line-through",
              )}
            >
              {v.title}
            </p>
            <p className="truncate text-xs text-muted-foreground">{when}</p>
          </div>
          {amount}
        </div>
        <div className="flex items-center justify-between pl-3.5">
          <div className="flex min-w-0 gap-1.5 overflow-hidden">
            <span className="truncate rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground">
              {v.label}
            </span>
            {v.detail && (
              <span className="truncate rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground">
                {v.detail}
              </span>
            )}
          </div>
          <span className="corner flex min-h-[46px] min-w-[120px] shrink-0 items-center justify-end gap-1 rounded-tl-[18px] px-6 text-sm font-semibold text-primary">
            {voided ? sw.records.voided : sw.home.openRecord}
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to="/records/$id"
      params={{ id: record.id }}
      className={cn(
        "flex min-h-14 items-center gap-3 py-[13px] active:scale-[0.99]",
        voided && "opacity-70",
      )}
    >
      {icon}
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "line-clamp-2 text-[14.5px] font-bold leading-snug text-foreground",
            voided && "line-through",
          )}
        >
          {v.title}
        </p>
        <p className="truncate text-[12.5px] text-muted-foreground">
          {/* The icon shows the type, so the label is only needed when there is no detail. */}
          {[v.detail || v.label, when].join(" · ")}
        </p>
        {voided && (
          <span className="mt-1 inline-block rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold text-secondary-foreground">
            {sw.records.voided}
          </span>
        )}
      </div>
      {amount}
    </Link>
  );
}
