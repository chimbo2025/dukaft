import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PrimaryButton, TextInput } from "@/components/form";
import { serverErrorText, sw } from "@/i18n/sw";
import { ApiError, messagesOf, request } from "@/web/api";
import { AuthFrame, ErrorBox } from "@/web/ui";

type Search = { uid?: string; token?: string };

export const Route = createFileRoute("/web/reset")({
  head: () => ({ meta: [{ title: `${sw.web.resetTitle} — ${sw.web.title}` }] }),
  validateSearch: (search: Record<string, unknown>): Search => ({
    ...(typeof search["uid"] === "string" ? { uid: search["uid"] } : {}),
    ...(typeof search["token"] === "string" ? { token: search["token"] } : {}),
  }),
  component: ResetPage,
});

/** Where the link in the password reset email leads: choose a new password. */
function ResetPage() {
  const { uid, token } = Route.useSearch();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [badLink, setBadLink] = useState(!uid || !token);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== repeat) {
      setErrors([sw.web.passwordsDiffer]);
      return;
    }
    setBusy(true);
    setErrors([]);
    try {
      await request("auth/password/reset", { body: { uid, token, newPassword: password } });
      toast.success(sw.web.passwordReset);
      await navigate({ to: "/web/login" });
    } catch (error) {
      if (error instanceof ApiError && error.codes.includes("reset_link_invalid")) setBadLink(true);
      else setErrors(messagesOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title={sw.web.resetTitle}>
      {badLink ? (
        <div className="mt-4">
          <p
            role="alert"
            className="rounded-[18px] bg-expense-soft p-4 text-sm font-semibold text-expense"
          >
            {serverErrorText["reset_link_invalid"]}
          </p>
          <Link
            to="/web/forgot"
            className="mt-4 inline-flex min-h-11 items-center text-sm font-bold text-primary"
          >
            {sw.web.askNewLink}
          </Link>
        </div>
      ) : (
        <form noValidate onSubmit={submit} className="mt-4">
          <Field label={sw.web.newPassword}>
            {(id) => (
              <TextInput
                id={id}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Field label={sw.web.repeatPassword}>
            {(id) => (
              <TextInput
                id={id}
                type="password"
                autoComplete="new-password"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              />
            )}
          </Field>
          <ErrorBox messages={errors} />
          <PrimaryButton type="submit" disabled={busy} className="mt-6">
            {sw.web.saveNewPassword}
          </PrimaryButton>
        </form>
      )}
    </AuthFrame>
  );
}
