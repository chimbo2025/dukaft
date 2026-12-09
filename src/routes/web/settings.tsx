import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, MoneyInput, PrimaryButton, Segmented, TextInput } from "@/components/form";
import { businessDate } from "@/domain/dates";
import { formatTsh } from "@/domain/money";
import { formatDate, sw } from "@/i18n/sw";
import { applyThemeChoice, readThemeChoice, type ThemeChoice } from "@/lib/theme";
import { can, messagesOf, request, type Billing, type Feature } from "@/web/api";
import { useSession, useShop } from "@/web/session";
import {
  ErrorBox,
  Loading,
  Panel,
  WebButton,
  WebHeader,
  tableClass,
  tdClass,
  thClass,
} from "@/web/ui";

export const Route = createFileRoute("/web/settings")({
  head: () => ({ meta: [{ title: `${sw.web.menu.settings} — ${sw.web.title}` }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const shop = useShop();
  const { me, chooseShop, logout } = useSession();
  return (
    <>
      <WebHeader title={sw.web.menu.settings} subtitle={me?.user.email} />
      <div className="grid gap-4 lg:grid-cols-2">
        <PackagePanel />
        {can.manageShop(shop.role) && <ShopDetails />}
        <ChangePassword />
        <Panel title={sw.settings.theme}>
          <ThemePicker />
        </Panel>
        <Panel title={sw.web.account}>
          <div className="flex flex-wrap gap-2">
            {(me?.shops.length ?? 0) > 1 && (
              <WebButton onClick={() => chooseShop("")}>{sw.web.switchShop}</WebButton>
            )}
            <WebButton variant="danger" onClick={() => void logout()}>
              {sw.web.logout}
            </WebButton>
          </div>
        </Panel>
      </div>
    </>
  );
}

const FEATURES: Feature[] = ["sync", "web_records", "staff", "reports", "statements", "assistant"];

/** The shop's package; owners also see when it ends and their payments. */
function PackagePanel() {
  const shop = useShop();
  const owner = can.manageShop(shop.role);
  const billing = useQuery({
    queryKey: ["web", shop.id, "billing"],
    queryFn: () => request<Billing>(`shops/${shop.id}/billing`),
    enabled: owner,
  });
  const pkg = billing.data?.package ?? shop.package;
  const payments = billing.data?.payments ?? [];
  return (
    <Panel title={sw.package.title} className="lg:col-span-2">
      <p className="text-xl font-bold text-foreground" data-testid="package-name">
        {pkg.name}
      </p>
      {owner && (
        <p className="text-sm text-muted-foreground">
          {pkg.endsOn ? sw.package.until(formatDate(pkg.endsOn)) : sw.package.noEnd}
        </p>
      )}
      <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
        {FEATURES.map((f) => {
          const included = pkg.features.includes(f);
          return (
            <li
              key={f}
              className={included ? "text-foreground" : "text-muted-foreground line-through"}
            >
              <span aria-hidden>{included ? "✓ " : "✗ "}</span>
              <span className="sr-only">
                {included ? sw.package.includes : sw.package.notIncluded}:{" "}
              </span>
              {sw.package.features[f]}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">
        {sw.package.limits(pkg.limits.staff, pkg.limits.phones)}
      </p>

      {owner && (
        <div className="mt-5">
          <h3 className="text-sm font-bold text-foreground">{sw.package.payments}</h3>
          {billing.isPending ? (
            <Loading />
          ) : billing.isError ? (
            <ErrorBox messages={messagesOf(billing.error)} />
          ) : payments.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{sw.package.noPayments}</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th className={thClass}>{sw.package.paidOn}</th>
                    <th className={thClass}>{sw.package.amount}</th>
                    <th className={thClass}>{sw.package.method}</th>
                    <th className={thClass}>{sw.package.title}</th>
                    <th className={thClass}>{sw.package.covers}</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className={tdClass}>{formatDate(p.paidOn)}</td>
                      <td className={tdClass}>{formatTsh(p.amount)}</td>
                      <td className={tdClass}>
                        {sw.package.methods[p.method] ?? p.method}
                        {p.reference && (
                          <span className="block text-xs text-muted-foreground">{p.reference}</span>
                        )}
                      </td>
                      <td className={tdClass}>{p.package}</td>
                      <td className={tdClass}>
                        {formatDate(p.startsOn)} – {formatDate(p.endsOn)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

function ShopDetails() {
  const shop = useShop();
  const { refresh } = useSession();
  const [form, setForm] = useState({
    name: shop.name,
    location: shop.location,
    openingCash: String(shop.openingCash || ""),
    openingDate: shop.openingDate,
    margin: shop.margin?.toString() ?? "",
  });
  const [errors, setErrors] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () =>
      request(`shops/${shop.id}`, {
        method: "PATCH",
        body: {
          name: form.name.trim(),
          location: form.location.trim(),
          openingCash: Number(form.openingCash || "0"),
          openingDate: form.openingDate,
          margin: form.margin === "" ? null : Number(form.margin),
        },
      }),
    onSuccess: async () => {
      setErrors([]);
      await refresh();
      toast.success(sw.common.saved);
    },
    onError: (error) => setErrors(messagesOf(error)),
  });
  return (
    <Panel title={sw.web.shopDetails}>
      <form
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label={sw.setup.shopName} className="mt-0">
          {(id) => (
            <TextInput
              id={id}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          )}
        </Field>
        <Field label={sw.setup.location}>
          {(id) => (
            <TextInput
              id={id}
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          )}
        </Field>
        <Field label={sw.setup.openingCash}>
          {(id) => (
            <MoneyInput
              id={id}
              value={form.openingCash}
              onChange={(openingCash) => setForm({ ...form, openingCash })}
            />
          )}
        </Field>
        <Field label={sw.web.openingDate}>
          {(id) => (
            <TextInput
              id={id}
              type="date"
              max={businessDate()}
              value={form.openingDate}
              onChange={(e) => setForm({ ...form, openingDate: e.target.value })}
            />
          )}
        </Field>
        <Field label={sw.settings.margin} hint={sw.settings.marginHint}>
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              inputMode="numeric"
              maxLength={2}
              value={form.margin}
              onChange={(e) => setForm({ ...form, margin: e.target.value.replace(/\D/g, "") })}
            />
          )}
        </Field>
        <ErrorBox messages={errors} />
        <PrimaryButton type="submit" disabled={save.isPending || !shop.isActive} className="mt-6">
          {sw.common.save}
        </PrimaryButton>
      </form>
    </Panel>
  );
}

function ChangePassword() {
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNew] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () => request("auth/password", { body: { currentPassword, newPassword } }),
    onSuccess: () => {
      setErrors([]);
      setCurrent("");
      setNew("");
      toast.success(sw.web.passwordChanged);
    },
    onError: (error) => setErrors(messagesOf(error)),
  });
  return (
    <Panel title={sw.web.newPassword}>
      <form
        noValidate
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label={sw.web.currentPassword} className="mt-0">
          {(id) => (
            <TextInput
              id={id}
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrent(e.target.value)}
            />
          )}
        </Field>
        <Field label={sw.web.newPassword}>
          {(id) => (
            <TextInput
              id={id}
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNew(e.target.value)}
            />
          )}
        </Field>
        <ErrorBox messages={errors} />
        <PrimaryButton type="submit" disabled={save.isPending} className="mt-6">
          {sw.common.save}
        </PrimaryButton>
      </form>
    </Panel>
  );
}

function ThemePicker() {
  const [theme, setTheme] = useState<ThemeChoice>(() => readThemeChoice());
  return (
    <Segmented
      label={sw.settings.theme}
      value={theme}
      onChange={(choice) => {
        setTheme(choice);
        applyThemeChoice(choice);
      }}
      options={[
        { value: "system", label: sw.settings.themeSystem },
        { value: "light", label: sw.settings.themeLight },
        { value: "dark", label: sw.settings.themeDark },
      ]}
    />
  );
}
