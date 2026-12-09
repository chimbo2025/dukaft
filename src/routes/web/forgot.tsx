import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Field, PrimaryButton, TextInput } from "@/components/form";
import { sw } from "@/i18n/sw";
import { messagesOf, request } from "@/web/api";
import { AuthFrame, ErrorBox } from "@/web/ui";

export const Route = createFileRoute("/web/forgot")({
  head: () => ({ meta: [{ title: `${sw.web.forgotTitle} — ${sw.web.title}` }] }),
  component: ForgotPage,
});

/** Asks for a reset link by email. The answer is the same for any email. */
function ForgotPage() {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      await request("auth/password/forgot", { body: { email: email.trim() } });
      setSent(true);
    } catch (error) {
      setErrors(messagesOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title={sw.web.forgotTitle}>
      {sent ? (
        <p
          role="status"
          className="mt-4 rounded-[18px] bg-sale-soft p-4 text-sm font-semibold text-sale"
        >
          {sw.web.linkSent}
        </p>
      ) : (
        <form noValidate onSubmit={submit} className="mt-4">
          <p className="text-sm text-muted-foreground">{sw.web.forgotHint}</p>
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
          <ErrorBox messages={errors} />
          <PrimaryButton type="submit" disabled={busy} className="mt-6">
            {sw.web.sendLink}
          </PrimaryButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/web/login" className="inline-flex min-h-11 items-center font-bold text-primary">
          {sw.web.backToLogin}
        </Link>
      </p>
    </AuthFrame>
  );
}
