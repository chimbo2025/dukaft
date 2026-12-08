import { useState } from "react";
import { toast } from "sonner";
import { PrimaryButton, SecondaryButton } from "@/components/form";
import { backupFileName, createBackup, markBackedUp } from "@/storage/backup";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";

function backupFile(data: ReturnType<typeof useLedger>, today: string): File {
  const json = JSON.stringify(createBackup(data), null, 1);
  return new File([json], backupFileName(data.shop!.name, today), { type: "application/json" });
}

/** Download the backup, or share it straight to WhatsApp or Drive where the phone supports it. */
export function BackupActions({ onDone }: { onDone?: () => void }) {
  const data = useLedger();
  const [busy, setBusy] = useState(false);
  const canShare =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [new File(["{}"], "x.json", { type: "application/json" })] });

  const download = () => {
    const file = backupFile(data, data.ledger.today());
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    markBackedUp();
    toast.success(sw.common.saved);
    onDone?.();
  };

  const share = async () => {
    setBusy(true);
    try {
      const file = backupFile(data, data.ledger.today());
      await navigator.share({ files: [file], title: file.name });
      markBackedUp();
      onDone?.();
    } catch (error) {
      // Closing the share sheet is not an error worth showing.
      if ((error as Error).name !== "AbortError") toast.error(sw.errors.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {canShare && (
        <PrimaryButton type="button" onClick={share} disabled={busy}>
          {sw.settings.share}
        </PrimaryButton>
      )}
      <SecondaryButton type="button" onClick={download} disabled={busy}>
        {sw.settings.exportFile}
      </SecondaryButton>
    </div>
  );
}
