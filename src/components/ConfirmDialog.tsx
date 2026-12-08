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
      <AlertDialogContent className="max-w-sm rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl font-extrabold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{body}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className="min-h-12 rounded-2xl text-base font-extrabold">
            {sw.common.cancel}
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={busy || !canConfirm}
            className={cn(
              "min-h-12 rounded-2xl text-base font-extrabold",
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
