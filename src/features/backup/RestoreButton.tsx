import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SecondaryButton } from "@/components/form";
import { formatDate, formatTime, sw } from "@/i18n/sw";
import { markBackedUp, parseBackup, type RestoredBackup } from "@/storage/backup";
import { useLedger } from "@/store/ledger";

/** Choose a backup file, see what is in it, then confirm before replacing everything. */
export function RestoreButton() {
  const { ledger } = useLedger();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<RestoredBackup | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const result = parseBackup(await file.text());
    if (input.current) input.current.value = "";
    if (!result.ok) {
      toast.error(sw.settings.badFile);
      return;
    }
    setPending(result.value);
  }

  async function restore() {
    if (!pending) return;
    setBusy(true);
    try {
      const { exportedAt: _exportedAt, ...data } = pending;
      await ledger.replaceAll(data);
      markBackedUp();
      toast.success(sw.settings.restored);
      setPending(null);
    } catch (error) {
      console.error(error);
      toast.error(sw.errors.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label={sw.settings.restore}
        data-testid="restore-input"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <SecondaryButton type="button" onClick={() => input.current?.click()}>
        {sw.settings.restore}
      </SecondaryButton>

      <AlertDialog open={!!pending} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent className="max-w-sm rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-extrabold">
              {sw.settings.restoreTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-base">
              {pending &&
                sw.settings.restoreSummary(
                  pending.shop?.name ?? "",
                  pending.records.length,
                  pending.customers.length,
                  `${formatDate(pending.exportedAt.slice(0, 10))} ${formatTime(pending.exportedAt)}`,
                )}{" "}
              {sw.settings.restoreBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="min-h-12 rounded-2xl text-base font-extrabold">
              {sw.common.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void restore();
              }}
              className="min-h-12 rounded-2xl bg-expense text-base font-extrabold text-expense-foreground hover:bg-expense/90"
            >
              {sw.settings.restore}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
