import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Field, MoneyInput, PrimaryButton, TextInput } from "@/components/form";
import { businessDate } from "@/domain/dates";
import { sw } from "@/i18n/sw";
import { messagesOf } from "@/web/api";
import { useSession } from "@/web/session";
import { AuthFrame, ErrorBox } from "@/web/ui";

export const Route = createFileRoute("/web/signup")({
  head: () => ({ meta: [{ title: `${sw.web.signup} — ${sw.web.title}` }] }),
  component: SignupPage,
});

function SignupPage() {
  const { signup } = useSession();
  const navigate = useNavigate();
  const today = businessDate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    shopName: "",
    location: "",
    openingCash: "",
    openingDate: today,
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      await signup({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        shop: {
          name: form.shopName.trim(),
          location: form.location.trim(),
          openingCash: Number(form.openingCash || "0"),
          openingDate: form.openingDate,
        },
      });
      await navigate({ to: "/web" });
    } catch (error) {
      setErrors(messagesOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title={sw.web.signupTitle}>
      <p className="mt-3 rounded-[18px] bg-muted p-3 text-sm text-muted-foreground">
        {sw.web.signupHint}
      </p>
      <form noValidate onSubmit={submit} className="mt-2">
        <Field label={sw.web.yourName}>
          {(id) => (
            <TextInput
              id={id}
              autoComplete="name"
              value={form.name}
              onChange={(e) => set("name")(e.target.value)}
            />
          )}
        </Field>
        <Field label={sw.web.email}>
          {(id) => (
            <TextInput
              id={id}
              type="email"
              autoComplete="username"
              value={form.email}
              onChange={(e) => set("email")(e.target.value)}
              placeholder={sw.web.emailPlaceholder}
            />
          )}
        </Field>
        <Field label={sw.web.password}>
          {(id) => (
            <TextInput
              id={id}
              type="password"
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => set("password")(e.target.value)}
            />
          )}
        </Field>
        <Field label={sw.setup.shopName}>
          {(id) => (
            <TextInput
              id={id}
              value={form.shopName}
              onChange={(e) => set("shopName")(e.target.value)}
              placeholder={sw.setup.shopNamePlaceholder}
            />
          )}
        </Field>
        <Field label={sw.setup.location}>
          {(id) => (
            <TextInput
              id={id}
              value={form.location}
              onChange={(e) => set("location")(e.target.value)}
              placeholder={sw.setup.locationPlaceholder}
            />
          )}
        </Field>
        <Field label={sw.setup.openingCash} hint={sw.setup.openingCashHint}>
          {(id, describedBy) => (
            <MoneyInput
              id={id}
              aria-describedby={describedBy}
              value={form.openingCash}
              onChange={set("openingCash")}
            />
          )}
        </Field>
        <Field label={sw.web.openingDate}>
          {(id) => (
            <TextInput
              id={id}
              type="date"
              max={today}
              value={form.openingDate}
              onChange={(e) => set("openingDate")(e.target.value)}
            />
          )}
        </Field>
        <ErrorBox messages={errors} />
        <PrimaryButton type="submit" disabled={busy} className="mt-6">
          {sw.web.signup}
        </PrimaryButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {sw.web.haveAccount}{" "}
        <Link to="/web/login" className="font-bold text-primary">
          {sw.web.login}
        </Link>
      </p>
    </AuthFrame>
  );
}
