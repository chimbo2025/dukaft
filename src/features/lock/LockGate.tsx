import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Delete } from "lucide-react";
import { toast } from "sonner";
import { Field, PrimaryButton, TextInput } from "@/components/form";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { LockContext } from "./context";
import {
  checkPin,
  cleanRecovery,
  hasPin,
  lockOnReturn,
  openWithRecovery,
  PIN_LENGTH,
  RECOVERY_LENGTH,
  waitLeft,
} from "./pin";

/**
 * Shows the lock screen instead of the app while the phone's PIN is asked:
 * when the app opens, and when it comes back after 5 minutes away.
 */
export function LockGate({ children }: { children: ReactNode }) {
  // null until the browser is read, so the app never shows before the lock.
  const [locked, setLocked] = useState<boolean | null>(null);

  useEffect(() => {
    setLocked(hasPin());
    let hiddenAt: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else {
        if (lockOnReturn(hiddenAt) && hasPin()) setLocked(true);
        hiddenAt = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const lock = useCallback(() => {
    if (hasPin()) setLocked(true);
  }, []);

  if (locked === null) return <div className="min-h-screen bg-background" aria-busy="true" />;
  if (locked) return <LockScreen onOpen={() => setLocked(false)} />;
  return <LockContext.Provider value={{ lock }}>{children}</LockContext.Provider>;
}

function LockScreen({ onOpen }: { onOpen: () => void }) {
  const [digits, setDigits] = useState("");
  const [error, setError] = useState<string>();
  const [waitMs, setWaitMs] = useState(() => waitLeft());
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const waiting = waitMs > 0;

  // Count the wait down once a second.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setWaitMs(waitLeft()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const submit = useCallback(
    async (pin: string) => {
      setBusy(true);
      const result = await checkPin(pin);
      setBusy(false);
      setDigits("");
      if (result.ok) {
        onOpen();
      } else {
        setWaitMs(result.waitMs);
        setError(result.waitMs > 0 ? undefined : sw.lock.wrong);
      }
    },
    [onOpen],
  );

  const press = useCallback(
    (key: string) => {
      if (busy || waiting) return;
      if (key === "back") {
        setDigits((d) => d.slice(0, -1));
        return;
      }
      setError(undefined);
      const next = (digits + key).slice(0, PIN_LENGTH);
      setDigits(next);
      if (next.length === PIN_LENGTH) void submit(next);
    },
    [busy, waiting, digits, submit],
  );

  // A keyboard works too (desktop browsers).
  useEffect(() => {
    if (recovering) return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("back");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, recovering]);

  const waitNote = waiting ? sw.lock.wait(Math.ceil(waitMs / 1000)) : undefined;

  if (recovering) {
    return (
      <Recovery
        waitNote={waitNote}
        onWait={setWaitMs}
        onBack={() => setRecovering(false)}
        onOpen={onOpen}
      />
    );
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 py-10">
      <img src="/icons/icon-192.png" alt="" className="h-16 w-16 rounded-2xl" />
      <h1 className="mt-5 text-xl font-extrabold text-foreground">{sw.lock.title}</h1>

      <div
        className="mt-6 flex gap-4"
        role="status"
        aria-label={sw.lock.entered(digits.length, PIN_LENGTH)}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            aria-hidden
            className={cn(
              "h-4 w-4 rounded-full border-2 border-primary",
              i < digits.length && "bg-primary",
            )}
          />
        ))}
      </div>

      <p role="alert" className="mt-4 min-h-[44px] text-center text-sm font-bold text-expense">
        {waitNote ?? error}
      </p>

      <div
        role="group"
        aria-label={sw.lock.keypad}
        className="mt-2 grid w-full max-w-[300px] grid-cols-3 gap-3"
      >
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <Key
            key={d}
            label={sw.lock.digit(Number(d))}
            disabled={busy || waiting}
            onPress={() => press(d)}
          >
            {d}
          </Key>
        ))}
        <span />
        <Key label={sw.lock.digit(0)} disabled={busy || waiting} onPress={() => press("0")}>
          0
        </Key>
        <Key
          label={sw.lock.erase}
          disabled={busy || waiting || !digits}
          onPress={() => press("back")}
        >
          <Delete className="h-6 w-6" aria-hidden />
        </Key>
      </div>

      <button
        type="button"
        onClick={() => setRecovering(true)}
        className="mt-8 min-h-12 px-4 text-sm font-bold text-primary underline-offset-4 hover:underline"
      >
        {sw.lock.forgot}
      </button>
    </main>
  );
}

function Key({
  children,
  label,
  disabled,
  onPress,
}: {
  children: ReactNode;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onPress}
      className="float grid h-16 place-items-center rounded-2xl border border-border text-2xl font-bold text-foreground active:scale-[0.97] disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function Recovery({
  waitNote,
  onWait,
  onBack,
  onOpen,
}: {
  waitNote: string | undefined;
  onWait: (ms: number) => void;
  onBack: () => void;
  onOpen: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (cleanRecovery(code).length !== RECOVERY_LENGTH) {
      setError(sw.lock.recoveryWrong);
      return;
    }
    setBusy(true);
    const result = await openWithRecovery(code);
    setBusy(false);
    if (result.ok) {
      toast.success(sw.lock.removed);
      onOpen();
    } else {
      onWait(result.waitMs);
      setError(result.waitMs > 0 ? undefined : sw.lock.recoveryWrong);
      setCode("");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-xl font-extrabold text-foreground">{sw.lock.recoveryTitle}</h1>
      <p className="mt-2 text-[14.5px] text-muted-foreground">{sw.lock.recoveryHint}</p>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <Field label={sw.lock.recoveryCode} error={waitNote ?? error}>
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              inputMode="numeric"
              autoComplete="off"
              maxLength={RECOVERY_LENGTH + 2}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          )}
        </Field>
        <PrimaryButton type="submit" className="mt-5" disabled={busy || !!waitNote}>
          {sw.lock.open}
        </PrimaryButton>
      </form>
      <p className="mt-6 text-[13.5px] text-muted-foreground">{sw.lock.noCode}</p>
      <button
        type="button"
        onClick={onBack}
        className="mt-4 min-h-12 self-start text-sm font-bold text-primary"
      >
        {sw.lock.backToPin}
      </button>
    </main>
  );
}
