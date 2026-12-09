import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { inputClass } from "@/components/form";
import { slideBarClass, slidePillClass } from "@/components/layout";
import type { LedgerRecord } from "@/domain/records";
import { formatDate, formatTime, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useLedger } from "@/store/ledger";
import { useSyncRole } from "@/sync/provider";

/**
 * Correct or void a record, and links to what it replaced or what replaced
 * it. Records are never edited: a correction voids the original and saves a
 * new record that points back to it.
 */
export function RecordActions({ record }: { record: LedgerRecord }) {
  const { records, ledger } = useLedger();
  // On an employee's linked phone, as on the web, only owners and managers void or correct.
  const mayChange = useSyncRole() !== "employee";
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const replacement = records.find((r) => r.replacesId === record.id);
  const active = record.voidedAt === undefined;
  const isClosing = record.type === "dayClosing";

  return (
    <div className="mt-4 space-y-3">
      {!active && (
        <div className="rounded-[18px] bg-expense-soft p-4 text-foreground">
          <p className="text-base font-bold text-expense">{sw.records.voided}</p>
          <p className="mt-1 text-sm">
            {sw.records.voidedAt}: {formatDate(record.voidedAt!.slice(0, 10))}{" "}
            {formatTime(record.voidedAt!)}
          </p>
          {record.voidReason && (
            <p className="text-sm">
              {sw.records.reason}: {record.voidReason}
            </p>
          )}
        </div>
      )}

      {replacement && (
        <Link
          to="/records/$id"
          params={{ id: replacement.id }}
          className="flex min-h-[52px] items-center justify-between rounded-[18px] border border-border px-4 text-[14.5px] font-bold text-primary"
        >
          {sw.records.replacedBy} ↗
        </Link>
      )}
      {record.replacesId !== undefined && (
        <Link
          to="/records/$id"
          params={{ id: record.replacesId }}
          className="flex min-h-[52px] items-center justify-between rounded-[18px] border border-border px-4 text-[14.5px] font-bold text-primary"
        >
          {sw.records.replaces} ↗
        </Link>
      )}

      {active && mayChange && (
        <>
          {isClosing && <p className="text-sm text-muted-foreground">{sw.closing.reopenHint}</p>}
          <ConfirmDialog
            title={sw.records.voidTitle}
            body={sw.records.voidBody}
            confirmLabel={isClosing ? sw.closing.reopen : sw.records.void}
            onConfirm={async () => {
              if (!reason.trim()) {
                setReasonError(true);
                return false;
              }
              const result = await ledger.voidRecord(record.id, reason);
              if (!result.ok) {
                toast.error(sw.errors.saveFailed);
                return false;
              }
              toast.success(sw.records.voided);
              setReason("");
              return true;
            }}
            trigger={
              <button
                type="button"
                className="min-h-[52px] w-full rounded-[18px] bg-expense-soft px-5 text-[15px] font-bold text-expense"
              >
                {isClosing ? sw.closing.reopen : sw.records.void}
              </button>
            }
          >
            <label className="block text-sm font-bold text-muted-foreground">
              {sw.records.voidReason}
              <input
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonError(false);
                }}
                placeholder={sw.records.voidReasonPlaceholder}
                aria-invalid={reasonError}
                className={cn(inputClass, "mt-1 text-base", reasonError && "border-expense")}
              />
            </label>
            {reasonError && (
              <p className="text-sm font-bold text-expense">{sw.records.voidReasonRequired}</p>
            )}
          </ConfirmDialog>
        </>
      )}
      {active && mayChange && !isClosing && (
        <div className={slideBarClass}>
          <Link
            to="/add"
            search={{ replaces: record.id }}
            title={sw.records.correctHint}
            className={slidePillClass}
          >
            {sw.records.correct}
          </Link>
          <span aria-hidden className="ml-auto font-bold tracking-[2px] text-white/75">
            ›››››
          </span>
        </div>
      )}
    </div>
  );
}
