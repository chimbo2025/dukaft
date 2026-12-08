import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, MoneyInput, PrimaryButton, Segmented, TextInput } from "@/components/form";
import { businessDate } from "@/domain/dates";
import { sw } from "@/i18n/sw";
import { applyThemeChoice, readThemeChoice, type ThemeChoice } from "@/lib/theme";
import { can, messagesOf, request } from "@/web/api";
import { useSession, useShop } from "@/web/session";
import { ErrorBox, Panel, WebButton, WebHeader } from "@/web/ui";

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

function ShopDetails() {
  const shop = useShop();
  const { refresh } = useSession();
  const [form, setForm] = useState({
    name: shop.name,
    location: shop.location,
    openingCash: String(shop.openingCash || ""),
    openingDate: shop.openingDate,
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
