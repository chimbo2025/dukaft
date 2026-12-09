import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Field, PrimaryButton, TextInput } from "@/components/form";
import { sw } from "@/i18n/sw";
import { messagesOf } from "@/web/api";
import { useSession } from "@/web/session";
import { AuthFrame, ErrorBox } from "@/web/ui";

export const Route = createFileRoute("/web/login")({
  head: () => ({ meta: [{ title: `${sw.web.login} — ${sw.web.title}` }] }),
  component: LoginPage,
});

function LoginPage() {
  const { login } = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      await login(email.trim(), password);
      await navigate({ to: "/web" });
    } catch (error) {
      setErrors(messagesOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title={sw.web.loginTitle}>
      <form noValidate onSubmit={submit} className="mt-4">
        <Field label={sw.web.email}>
          {(id) => (
            <TextInput
              id={id}
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={sw.web.emailPlaceholder}
            />
          )}
        </Field>
        <Field label={sw.web.password}>
          {(id) => (
            <TextInput
              id={id}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        <ErrorBox messages={errors} />
        <PrimaryButton type="submit" disabled={busy} className="mt-6">
          {sw.web.login}
        </PrimaryButton>
      </form>
      <p className="mt-4 text-center text-sm">
        <Link to="/web/forgot" className="inline-flex min-h-11 items-center font-bold text-primary">
          {sw.web.forgot}
        </Link>
      </p>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {sw.web.noAccount}{" "}
        <Link to="/web/signup" className="font-bold text-primary">
          {sw.web.signup}
        </Link>
      </p>
    </AuthFrame>
  );
}
