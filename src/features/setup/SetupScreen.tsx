import { useState, type FormEvent, type ReactNode } from "react";
import { Field, MoneyInput, PrimaryButton, SecondaryButton, TextInput } from "@/components/form";
import { sw } from "@/i18n/sw";
import { demoData } from "@/storage/demo";
import { useLedger } from "@/store/ledger";
import { LinkForm } from "@/features/sync/SyncCard";

/** Shown instead of every screen until the phone has a shop. */
export function SetupScreen({ restore }: { restore?: ReactNode }) {
  const { ledger } = useLedger();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [openingCash, setOpeningCash] = useState("");
  const [errors, setErrors] = useState<{ name?: string; cash?: string }>({});
  const [busy, setBusy] = useState(false);
  const [linking, setLinking] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await ledger.createShop({ name, location, openingCash });
      if (!result.ok) {
        setErrors(
          result.error === "name_required"
            ? { name: sw.setup.nameRequired }
            : { cash: sw.setup.openingCashInvalid },
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function startDemo() {
    setBusy(true);
    try {
      await ledger.replaceAll(demoData(ledger.today()));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-5 pb-10 pt-10">
      <div className="hero relative overflow-hidden rounded-[2rem] p-6">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/10"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-24 right-16 h-44 w-44 rounded-full bg-white/10"
        />
        <span className="relative grid h-16 w-16 place-items-center rounded-full bg-white/95 shadow-sm">
          <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
        </span>
        <h1 className="relative mt-5 text-[1.75rem] font-extrabold leading-tight">
          {sw.setup.welcome}
        </h1>
        <p className="relative mt-2 text-base">{sw.setup.intro}</p>
      </div>

      <form onSubmit={submit} noValidate>
        <Field label={sw.setup.shopName} error={errors.name}>
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              aria-invalid={!!errors.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={sw.setup.shopNamePlaceholder}
              autoComplete="organization"
            />
          )}
        </Field>
        <Field label={`${sw.setup.location} (${sw.common.optional})`}>
          {(id) => (
            <TextInput
              id={id}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={sw.setup.locationPlaceholder}
            />
          )}
        </Field>
        <Field label={sw.setup.openingCash} hint={sw.setup.openingCashHint} error={errors.cash}>
          {(id, describedBy) => (
            <MoneyInput
              id={id}
              aria-describedby={describedBy}
              value={openingCash}
              onChange={setOpeningCash}
              placeholder="0"
            />
          )}
        </Field>

        <p className="mt-4 rounded-3xl bg-deni-soft p-4 text-sm font-bold text-deni">
          {sw.setup.storageWarning}
        </p>

        <PrimaryButton type="submit" disabled={busy} className="mt-6">
          {sw.setup.start}
        </PrimaryButton>
      </form>

      <div className="mt-8 space-y-3 border-t border-border/70 pt-6">
        <SecondaryButton type="button" onClick={startDemo} disabled={busy}>
          {sw.setup.demo}
        </SecondaryButton>
        <p className="text-center text-sm text-muted-foreground">{sw.setup.demoHint}</p>
        {restore}
      </div>

      <div className="mt-8 border-t border-border/70 pt-6">
        {linking ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">{sw.sync.setupHint}</p>
            <LinkForm />
          </>
        ) : (
          <SecondaryButton type="button" onClick={() => setLinking(true)}>
            {sw.sync.setupLink}
          </SecondaryButton>
        )}
      </div>
    </main>
  );
}
