import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { inputClass } from "@/components/form";
import type { LedgerRecord } from "@/domain/records";
import { formatDate, formatTime, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useLedger } from "@/store/ledger";

/**
 * Correct or void a record, and links to what it replaced or what replaced
 * it. Records are never edited: a correction voids the original and saves a
 * new record that points back to it.
 */
export function RecordActions({ record }: { record: LedgerRecord }) {
  const { records, ledger } = useLedger();
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(false);
  const replacement = records.find((r) => r.replacesId === record.id);
  const active = record.voidedAt === undefined;
  const isClosing = record.type === "dayClosing";

  return (
    <div className="mt-4 space-y-3">
      {!active && (
        <div className="tint rounded-3xl p-4 text-foreground">
          <p className="text-base font-extrabold">{sw.records.voided}</p>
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
          className="glass flex min-h-14 items-center justify-between rounded-full px-5 text-base font-extrabold text-primary"
        >
          {sw.records.replacedBy} →
        </Link>
      )}
      {record.replacesId !== undefined && (
        <Link
          to="/records/$id"
          params={{ id: record.replacesId }}
          className="glass flex min-h-14 items-center justify-between rounded-full px-5 text-base font-extrabold text-primary"
        >
          {sw.records.replaces} →
        </Link>
      )}

      {active && !isClosing && (
        <Link
          to="/add"
          search={{ replaces: record.id }}
          className="brand flex min-h-16 items-center justify-between gap-3 rounded-full p-1.5 pr-5 active:scale-[0.99]"
        >
          <span className="flex min-h-[3.25rem] items-center rounded-full bg-white/95 px-6 text-base font-extrabold text-hero shadow-sm">
            {sw.records.correct}
          </span>
          <span className="min-w-0 truncate text-sm font-bold">{sw.records.correctHint}</span>
        </Link>
      )}

      {active && (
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
                className="min-h-14 w-full rounded-full border-2 border-expense bg-card px-5 text-base font-extrabold text-expense"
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
    </div>
  );
}
