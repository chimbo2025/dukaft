import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, MoneyInput, PrimaryButton, TextInput } from "@/components/form";
import { businessDate } from "@/domain/dates";
import { closingDifference } from "@/domain/ledger";
import { formatTsh, parseAmount } from "@/domain/money";
import { amountErrorText, formatDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { can, messagesOf, request, type CashPosition } from "@/web/api";
import { useShop } from "@/web/session";
import { ErrorBox, Loading, Panel, WebButton, WebHeader, recordKeys } from "@/web/ui";

export const Route = createFileRoute("/web/closing")({
  head: () => ({ meta: [{ title: `${sw.web.menu.closing} — ${sw.web.title}` }] }),
  component: ClosingPage,
});

function ClosingPage() {
  const shop = useShop();
  const queryClient = useQueryClient();
  const today = businessDate();
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const cash = useQuery({
    queryKey: ["web", shop.id, "cash", today],
    queryFn: () => request<CashPosition>(`shops/${shop.id}/cash?date=${today}`),
  });
  const refresh = () =>
    Promise.all(recordKeys(shop.id).map((key) => queryClient.invalidateQueries({ queryKey: key })));

  const close = useMutation({
    mutationFn: (countedCash: number) =>
      request(`shops/${shop.id}/records`, {
        body: {
          type: "dayClosing",
          businessDate: today,
          countedCash,
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      }),
    onSuccess: async () => {
      await refresh();
      toast.success(sw.closing.save);
      setCounted("");
      setNote("");
      setErrors([]);
    },
    onError: (error) => setErrors(messagesOf(error)),
  });
  const reopen = useMutation({
    mutationFn: (id: string) =>
      request(`shops/${shop.id}/records/${id}/void`, { body: { reason: sw.closing.reopen } }),
    onSuccess: refresh,
    onError: (error) => setErrors(messagesOf(error)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (counted === "0") return close.mutate(0);
    const parsed = parseAmount(counted);
    if (!parsed.ok) setErrors([amountErrorText[parsed.error]]);
    else close.mutate(parsed.value);
  }

  if (cash.isPending) return <Loading />;
  if (cash.isError) return <ErrorBox messages={messagesOf(cash.error)} />;
  const c = cash.data;
  const closing = c.closing?.type === "dayClosing" ? c.closing : null;
  const countedValue = parseAmount(counted);
  const preview = countedValue.ok
    ? countedValue.value - c.expected
    : counted === "0"
      ? -c.expected
      : null;

  const differenceText = (diff: number) =>
    diff === 0 ? sw.closing.exact : diff > 0 ? sw.closing.extra(diff) : sw.closing.short(-diff);

  return (
    <>
      <WebHeader title={sw.web.closingToday} subtitle={formatDate(today)} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={sw.closing.expected}>
          <p className="text-3xl font-bold tabular-nums text-foreground">{formatTsh(c.expected)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{sw.closing.expectedHint}</p>
          <dl className="mt-4 divide-y divide-border text-sm">
            {(
              [
                [
                  c.lastClosingDate ? sw.closing.startedFrom(c.start) : sw.closing.start,
                  c.start,
                  "",
                ],
                [sw.closing.cashSales, c.breakdown.sales, "+"],
                [sw.closing.cashRepayments, c.breakdown.repayments, "+"],
                [sw.closing.transfersIn, c.breakdown.transfersIn, "+"],
                [sw.closing.cashExpenses, c.breakdown.expenses, "−"],
                [sw.closing.cashHousehold, c.breakdown.household, "−"],
                [sw.closing.transfersOut, c.breakdown.transfersOut, "−"],
              ] as const
            ).map(([label, value, sign]) => (
              <div key={label} className="flex justify-between gap-3 py-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-bold tabular-nums">
                  {sign}
                  {formatTsh(value)}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title={closing ? sw.home.dayClosed : sw.closing.counted}>
          {closing ? (
            <>
              <p className="text-3xl font-bold tabular-nums">{formatTsh(closing.countedCash)}</p>
              <p
                className={cn(
                  "mt-2 inline-block rounded-full px-3 py-1 text-sm font-bold",
                  closingDifference(closing) === 0
                    ? "bg-sale-soft text-sale"
                    : closingDifference(closing) > 0
                      ? "bg-deni-soft text-deni"
                      : "bg-expense-soft text-expense",
                )}
              >
                {differenceText(closingDifference(closing))}
              </p>
              {closing.note && <p className="mt-3 text-sm text-muted-foreground">{closing.note}</p>}
              {can.correct(shop.role) && shop.isActive && (
                <div className="mt-5">
                  <p className="mb-2 text-sm text-muted-foreground">{sw.closing.reopenHint}</p>
                  <WebButton
                    variant="danger"
                    disabled={reopen.isPending}
                    onClick={() => reopen.mutate(closing.id)}
                  >
                    {sw.closing.reopen}
                  </WebButton>
                </div>
              )}
              <ErrorBox messages={errors} />
            </>
          ) : (
            <form noValidate onSubmit={submit}>
              <Field label={sw.closing.counted}>
                {(id) => <MoneyInput id={id} value={counted} onChange={setCounted} />}
              </Field>
              {preview !== null && (
                <p className="mt-2 px-1 text-sm font-bold text-foreground">
                  {sw.closing.difference}: {differenceText(preview)}
                </p>
              )}
              <Field label={sw.common.note}>
                {(id) => (
                  <TextInput id={id} value={note} onChange={(e) => setNote(e.target.value)} />
                )}
              </Field>
              <ErrorBox messages={errors} />
              <PrimaryButton
                type="submit"
                disabled={close.isPending || !shop.isActive}
                className="mt-6"
              >
                {sw.closing.save}
              </PrimaryButton>
            </form>
          )}
        </Panel>
      </div>
    </>
  );
}
