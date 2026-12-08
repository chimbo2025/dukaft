import { useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";

/** Asks before an action that cannot be undone. */
export function ConfirmDialog({
  trigger,
  title,
  body,
  confirmLabel,
  onConfirm,
  children,
  danger = true,
  canConfirm = true,
}: {
  trigger: ReactNode;
  title: string;
  body: string;
  confirmLabel: string;
  /** Return false to keep the dialog open, e.g. when a field is missing. */
  onConfirm: () => unknown;
  children?: ReactNode;
  danger?: boolean;
  canConfirm?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-lg font-bold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-[14.5px]">{body}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className="mt-0 min-h-[52px] rounded-[18px] border-0 bg-muted text-[15px] font-bold text-foreground">
            {sw.common.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={busy || !canConfirm}
            className={cn(
              "mt-0 min-h-[52px] rounded-[18px] border-0 bg-muted text-[15px] font-bold text-foreground",
              danger
                ? "bg-expense text-expense-foreground hover:bg-expense/90"
                : "bg-primary text-primary-foreground",
            )}
            onClick={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const result = await onConfirm();
                if (result !== false) setOpen(false);
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
