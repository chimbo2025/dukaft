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
        <div className="rounded-3xl bg-secondary p-4 text-secondary-foreground">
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
          className="flex min-h-12 items-center rounded-2xl bg-card px-4 text-base font-extrabold text-primary shadow-sm"
        >
          {sw.records.replacedBy} →
        </Link>
      )}
      {record.replacesId !== undefined && (
        <Link
          to="/records/$id"
          params={{ id: record.replacesId }}
          className="flex min-h-12 items-center rounded-2xl bg-card px-4 text-base font-extrabold text-primary shadow-sm"
        >
          {sw.records.replaces} →
        </Link>
      )}

      {active && !isClosing && (
        <Link
          to="/add"
          search={{ replaces: record.id }}
          className="flex min-h-14 flex-col justify-center rounded-2xl bg-primary px-4 py-2 text-primary-foreground shadow-sm"
        >
          <span className="text-lg font-extrabold">{sw.records.correct}</span>
          <span className="text-sm opacity-95">{sw.records.correctHint}</span>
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
                className="min-h-14 w-full rounded-2xl border-2 border-expense bg-card px-4 text-lg font-extrabold text-expense"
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
