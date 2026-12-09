import { Link } from "@tanstack/react-router";
import { CloudOff, RefreshCw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Field, PrimaryButton, SecondaryButton, TextInput } from "@/components/form";
import { Card } from "@/components/layout";
import { describeRecord } from "@/features/records/describe";
import { addDays } from "@/domain/dates";
import { formatDate, formatTime, sw } from "@/i18n/sw";
import { useCustomerMap, useLedger } from "@/store/ledger";
import type { SignIn } from "@/sync/engine";
import { syncErrorText } from "@/sync/errors";
import { useSync } from "@/sync/provider";

const when = (iso: string) => `${formatDate(iso.slice(0, 10))} ${formatTime(iso)}`;

/**
 * Email and password of the web system, then the shop to join. Used in
 * Settings and on the first screen of a new phone.
 */
export function LinkForm({ onLinked }: { onLinked?: () => void }) {
  const { engine } = useSync();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState<SignIn | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function link(signedIn: SignIn, shopId: string) {
    const result = await engine.link(signedIn, shopId);
    // Linked even if the first sync failed (offline): it is retried on its own.
    if (engine.getSnapshot().link) {
      toast.success(sw.sync.linked);
      onLinked?.();
    } else if (!result.ok) {
      setError(syncErrorText(result.error));
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const result = await engine.signIn(email.trim(), password);
      if (!result.ok) {
        setError(syncErrorText(result.error));
        return;
      }
      const shops = result.value.shops;
      if (shops.length === 0) setError(syncErrorText("no_shops"));
      else if (shops.length === 1) await link(result.value, shops[0]!.id);
      else setSession(result.value);
    } finally {
      setBusy(false);
    }
  }

  if (session) {
    return (
      <div>
        <p className="text-sm font-bold text-foreground">{sw.sync.chooseShop}</p>
        <div className="mt-3 space-y-2">
          {session.shops.map((s) => (
            <SecondaryButton
              key={s.id}
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await link(session, s.id);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {sw.sync.linkShop(s.name)} · {sw.sync.roles[s.role]}
            </SecondaryButton>
          ))}
        </div>
        {error && <p className="mt-3 text-sm font-bold text-expense">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field label={sw.web.email} className="mt-0">
        {(id) => (
          <TextInput
            id={id}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={sw.web.emailPlaceholder}
          />
        )}
      </Field>
      <Field label={sw.web.password} error={error}>
        {(id, describedBy) => (
          <TextInput
            id={id}
            type="password"
            autoComplete="current-password"
            aria-describedby={describedBy}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      <PrimaryButton type="submit" disabled={busy} className="mt-4">
        {sw.sync.signIn}
      </PrimaryButton>
    </form>
  );
}

/** Settings: link this phone, or see how sync is doing. */
export function SyncCard() {
  const { engine, link, syncing, pending } = useSync();
  const { records, customers, products, suppliers, shop, ledger } = useLedger();
  const customerMap = useCustomerMap();

  if (!link) {
    return (
      <Card>
        <p className="mb-4 text-[13.5px] text-muted-foreground">{sw.sync.hint}</p>
        {shop?.demo ? (
          <p className="text-sm font-bold text-deni">{syncErrorText("demo_shop")}</p>
        ) : (
          <LinkForm />
        )}
      </Card>
    );
  }

  const describe = (kind: string, id: string | null) => {
    if (kind === "record") {
      const r = records.find((x) => x.id === id);
      if (r) {
        const v = describeRecord(r, customerMap);
        return { text: `${v.label}: ${v.title} · ${v.amount}`, id: r.id };
      }
    }
    if (kind === "customer") {
      const c = customers.find((x) => x.id === id);
      if (c) return { text: `${sw.sync.kinds.customer}: ${c.name}`, id: null };
    }
    if (kind === "supplier") {
      const s = suppliers.find((x) => x.id === id);
      if (s) return { text: `${sw.sync.kinds.supplier}: ${s.name}`, id: null };
    }
    if (kind === "product") {
      const p = products.find((x) => x.id === id);
      if (p) return { text: `${sw.sync.kinds.product}: ${p.name}`, id: null };
    }
    return {
      text: sw.sync.kinds[kind as "record" | "customer" | "product" | "supplier" | "shop"] ?? kind,
      id: null,
    };
  };

  return (
    <Card>
      <p className="text-sm font-bold text-sale">{sw.sync.linked}</p>
      <p className="mt-1 text-[13.5px] text-muted-foreground">
        {sw.sync.linkedAs(link.user.email, sw.sync.roles[link.role])}
      </p>
      {link.package && (
        <p className="mt-1 text-[13.5px] text-muted-foreground" data-testid="sync-package">
          {sw.package.title}: <b className="text-foreground">{link.package.name}</b>
          {link.package.endsOn ? ` · ${sw.package.until(formatDate(link.package.endsOn))}` : ""}
        </p>
      )}
      {link.package?.endsOn && link.package.endsOn <= addDays(ledger.today(), 7) && (
        <p className="mt-3 rounded-2xl bg-deni-soft p-3 text-sm font-bold text-deni">
          {sw.package.endsSoon(formatDate(link.package.endsOn))}
        </p>
      )}
      {link.package && !link.package.features.includes("sync") && (
        <p className="mt-3 rounded-2xl bg-deni-soft p-3 text-sm font-bold text-deni">
          {sw.sync.noSyncFeature}
        </p>
      )}
      <p className="mt-3 text-sm text-foreground">
        {syncing
          ? sw.sync.syncing
          : link.lastSyncAt
            ? sw.sync.lastSync(when(link.lastSyncAt))
            : sw.sync.neverSynced}
      </p>
      <p
        className="mt-1 text-sm font-bold text-foreground"
        data-testid="sync-pending"
        data-count={pending}
      >
        {pending ? sw.sync.waiting(pending) : sw.sync.allSent}
      </p>
      {link.lastError && !syncing && (
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-deni-soft p-3 text-sm font-bold text-deni">
          <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {syncErrorText(link.lastError)}
        </p>
      )}
      {!link.shopActive && (
        <p className="mt-3 rounded-2xl bg-deni-soft p-3 text-sm font-bold text-deni">
          {sw.sync.suspended}
        </p>
      )}
      {link.role === "employee" && (
        <p className="mt-3 text-[13px] text-muted-foreground">{sw.sync.employeeNote}</p>
      )}

      {link.rejected.length > 0 && (
        <div className="mt-4 rounded-2xl border border-expense/40 p-3">
          <p className="text-sm font-bold text-expense">{sw.sync.rejectedTitle}</p>
          <p className="text-[13px] text-muted-foreground">{sw.sync.rejectedHint}</p>
          <ul className="mt-2 space-y-2">
            {link.rejected.map((r, i) => {
              const item = describe(r.kind, r.id);
              return (
                <li key={`${r.id}-${i}`} className="text-sm">
                  {item.id ? (
                    <Link
                      to="/records/$id"
                      params={{ id: item.id }}
                      className="font-bold text-primary"
                    >
                      {item.text}
                    </Link>
                  ) : (
                    <b className="text-foreground">{item.text}</b>
                  )}
                  <span className="block text-muted-foreground">
                    {r.errors.map(syncErrorText).join(" ")}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <PrimaryButton
        type="button"
        className="mt-4"
        disabled={syncing}
        onClick={async () => {
          const result = await engine.syncNow();
          if (result.ok) toast.success(sw.sync.synced);
          else toast.error(syncErrorText(result.error));
        }}
      >
        <RefreshCw className={syncing ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"} aria-hidden />
        {sw.sync.syncNow}
      </PrimaryButton>
      <ConfirmDialog
        title={sw.sync.unlinkTitle}
        body={sw.sync.unlinkBody}
        confirmLabel={sw.sync.unlink}
        onConfirm={() => engine.unlink()}
        trigger={
          <SecondaryButton type="button" className="mt-3">
            {sw.sync.unlink}
          </SecondaryButton>
        }
      />
    </Card>
  );
}
