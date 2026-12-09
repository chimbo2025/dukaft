import { useEffect, useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Field, PrimaryButton, SecondaryButton, TextInput } from "@/components/form";
import { Card, IconTile } from "@/components/layout";
import { sw } from "@/i18n/sw";
import { useLock } from "./context";
import {
  changePin,
  formatRecovery,
  hasPin,
  isPinShaped,
  PIN_LENGTH,
  removePin,
  setPin,
  type Check,
} from "./pin";

type Mode = "idle" | "set" | "change" | "remove";

/** The PIN section of Settings: set, change, remove, lock now. */
export function PinSettings() {
  const { lock } = useLock();
  const [on, setOn] = useState(false);
  const [mode, setMode] = useState<Mode>("idle");
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => setOn(hasPin()), []);

  function done(message?: string) {
    setOn(hasPin());
    setMode("idle");
    if (message) toast.success(message);
  }

  return (
    <Card>
      <div className="flex items-start gap-3">
        <IconTile icon={Lock} />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] text-muted-foreground">
            {on ? sw.lock.onHint : sw.lock.offHint}
          </p>
          <p className="mt-2 text-[12.5px] text-muted-foreground">{sw.lock.notSecret}</p>
        </div>
      </div>

      {mode === "idle" && (
        <div className="mt-4 grid gap-2.5">
          {on ? (
            <>
              <SecondaryButton type="button" onClick={lock}>
                {sw.lock.lockNow}
              </SecondaryButton>
              <SecondaryButton type="button" onClick={() => setMode("change")}>
                {sw.lock.change}
              </SecondaryButton>
              <SecondaryButton type="button" onClick={() => setMode("remove")}>
                {sw.lock.remove}
              </SecondaryButton>
            </>
          ) : (
            <SecondaryButton type="button" onClick={() => setMode("set")}>
              {sw.lock.set}
            </SecondaryButton>
          )}
        </div>
      )}

      {mode !== "idle" && (
        <PinForm
          mode={mode}
          onCancel={() => setMode("idle")}
          onSet={(recovery) => {
            setCode(recovery);
            done();
          }}
          onDone={done}
        />
      )}

      <AlertDialog open={code !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold">{sw.lock.codeTitle}</AlertDialogTitle>
            <AlertDialogDescription className="text-[14.5px]">
              {sw.lock.codeBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p
            data-testid="recovery-code"
            className="my-2 text-center text-3xl font-extrabold tracking-[4px] text-foreground tabular-nums"
          >
            {code && formatRecovery(code)}
          </p>
          <AlertDialogFooter>
            <AlertDialogAction
              onClick={() => setCode(null)}
              className="min-h-[52px] rounded-[18px] text-[15px] font-bold"
            >
              {sw.lock.codeDone}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function PinForm({
  mode,
  onCancel,
  onSet,
  onDone,
}: {
  mode: Exclude<Mode, "idle">;
  onCancel: () => void;
  onSet: (recovery: string) => void;
  onDone: (message?: string) => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string; repeat?: string }>({});
  const [busy, setBusy] = useState(false);
  const asksCurrent = mode !== "set";
  const asksNew = mode !== "remove";

  function wrongCurrent(result: Check) {
    if (result.ok) return;
    setCurrent("");
    setErrors({
      current: result.waitMs > 0 ? sw.lock.wait(Math.ceil(result.waitMs / 1000)) : sw.lock.wrong,
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (asksCurrent && !isPinShaped(current)) found.current = sw.lock.shape;
    if (asksNew && !isPinShaped(next)) found.next = sw.lock.shape;
    else if (asksNew && next !== repeat) found.repeat = sw.lock.mismatch;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (mode === "set") {
        onSet(await setPin(next));
      } else if (mode === "change") {
        const result = await changePin(current, next);
        if (result.ok) onDone(sw.lock.changed);
        else wrongCurrent(result);
      } else {
        const result = await removePin(current);
        if (result.ok) onDone(sw.lock.removed);
        else wrongCurrent(result);
      }
    } finally {
      setBusy(false);
    }
  }

  const pinInput = (value: string, set: (v: string) => void) =>
    function PinField(id: string, describedBy: string | undefined) {
      return (
        <TextInput
          id={id}
          aria-describedby={describedBy}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={PIN_LENGTH}
          value={value}
          onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
        />
      );
    };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="mt-2">
      {asksCurrent && (
        <Field label={sw.lock.current} error={errors.current}>
          {pinInput(current, setCurrent)}
        </Field>
      )}
      {asksNew && (
        <>
          <Field label={sw.lock.newPin} error={errors.next}>
            {pinInput(next, setNext)}
          </Field>
          <Field label={sw.lock.repeat} error={errors.repeat}>
            {pinInput(repeat, setRepeat)}
          </Field>
        </>
      )}
      <PrimaryButton type="submit" className="mt-5" disabled={busy}>
        {{ set: sw.lock.set, change: sw.lock.change, remove: sw.lock.remove }[mode]}
      </PrimaryButton>
      <SecondaryButton type="button" className="mt-2.5" onClick={onCancel}>
        {sw.common.cancel}
      </SecondaryButton>
    </form>
  );
}
