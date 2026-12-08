import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorList, Field, MoneyInput, PrimaryButton, TextInput } from "@/components/form";
import { EmptyState, Page, PageHeader, SectionTitle, Sheet } from "@/components/layout";
import { RecordCard } from "@/components/RecordCard";
import { isIsoDate } from "@/domain/dates";
import { cashPosition, closingDifference, closingFor } from "@/domain/ledger";
import { formatTsh, parseAmount } from "@/domain/money";
import { errorTexts } from "@/features/add/shared";
import { amountErrorText, formatDate, sw } from "@/i18n/sw";
import { useLedger, useToday } from "@/store/ledger";

type Search = { date?: string };

export const Route = createFileRoute("/closing")({
  validateSearch: (s: Record<string, unknown>): Search =>
    typeof s["date"] === "string" && isIsoDate(s["date"]) ? { date: s["date"] } : {},
  head: () => ({ meta: [{ title: `${sw.closing.title} — dukaLedger` }] }),
  component: ClosingScreen,
});

function ClosingScreen() {
  const { shop, records, ledger } = useLedger();
  const { today } = useToday();
  const search = Route.useSearch();
  const date = search.date && search.date <= today ? search.date : today;
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const existing = closingFor(records, date);
  const view = useMemo(() => {
    if (!shop) return null;
    return {
      ...cashPosition(records, shop, date),
      past: records
        .filter((r) => r.type === "dayClosing")
        .sort(
          (a, b) =>
            b.businessDate.localeCompare(a.businessDate) || b.createdAt.localeCompare(a.createdAt),
        )
        .slice(0, 10),
    };
  }, [records, shop, date]);

  if (!shop || !view) return null;

  const countedValue = counted ? parseAmount(counted) : null;
  const difference = countedValue?.ok
    ? closingDifference({ expectedCash: view.expected, countedCash: countedValue.value })
    : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const raw = counted.trim();
    const parsed = raw === "0" ? { ok: true as const, value: 0 } : parseAmount(raw);
    if (!parsed.ok) {
      setErrors([amountErrorText[parsed.error]]);
      return;
    }
    setBusy(true);
    try {
      const result = await ledger.addRecord({
        type: "dayClosing",
        businessDate: date,
        expectedCash: view!.expected,
        countedCash: parsed.value,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      if (!result.ok) {
        setErrors(errorTexts(result.error));
        return;
      }
      toast.success(sw.home.dayClosed);
      setCounted("");
      setNote("");
      setErrors([]);
    } catch (err) {
      console.error(err);
      setErrors([sw.errors.saveFailed]);
    } finally {
      setBusy(false);
    }
  }

  const b = view.breakdown;
  const rows: [string, number, "in" | "out"][] = [
    [sw.closing.cashSales, b.sales, "in"],
    [sw.closing.cashRepayments, b.repayments, "in"],
    [sw.closing.transfersIn, b.transfersIn, "in"],
    [sw.closing.cashExpenses, b.expenses, "out"],
    [sw.closing.cashHousehold, b.household, "out"],
    [sw.closing.transfersOut, b.transfersOut, "out"],
  ];

  return (
    <Page>
      <PageHeader
        title={sw.closing.title}
        subtitle={`${sw.closing.subtitle} · ${formatDate(date)}`}
        back
      />

      {existing ? (
        <div className="mt-5 space-y-3">
          <p className="tint rounded-3xl p-4 text-base font-extrabold text-sale">
            {sw.closing.alreadyClosed}
          </p>
          <RecordCard record={existing} />
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <section className="hero relative mt-5 overflow-hidden rounded-[2rem] p-5">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-white/10"
            />
            <p className="relative text-sm font-bold">{sw.closing.expected}</p>
            <p className="relative mt-1 text-[2.25rem] font-extrabold leading-tight tabular-nums tracking-tight">
              {formatTsh(view.expected)}
            </p>
            <p className="relative mt-2 text-sm">{sw.closing.expectedHint}</p>
          </section>

          <details className="glass mt-3 rounded-[1.75rem] px-5 py-4">
            <summary className="flex min-h-8 cursor-pointer items-center text-base font-extrabold text-foreground">
              {sw.closing.breakdown}
            </summary>
            <dl className="mt-2 divide-y divide-border text-sm">
              <div className="flex justify-between py-2">
                <dt className="font-bold text-muted-foreground">{sw.closing.start}</dt>
                <dd className="font-extrabold tabular-nums">{formatTsh(view.start)}</dd>
              </div>
              {rows
                .filter(([, amount]) => amount > 0)
                .map(([label, amount, dir]) => (
                  <div key={label} className="flex justify-between py-2">
                    <dt className="font-bold text-muted-foreground">{label}</dt>
                    <dd
                      className={`font-extrabold tabular-nums ${dir === "in" ? "text-sale" : "text-expense"}`}
                    >
                      {dir === "in" ? "+" : "−"}
                      {formatTsh(amount)}
                    </dd>
                  </div>
                ))}
            </dl>
          </details>

          <Field label={sw.closing.counted}>
            {(id) => <MoneyInput id={id} value={counted} onChange={setCounted} placeholder="0" />}
          </Field>

          {difference !== null && (
            <p
              className={`mt-3 rounded-3xl p-4 text-base font-extrabold ${
                difference === 0
                  ? "bg-sale-soft text-sale"
                  : difference > 0
                    ? "bg-deni-soft text-deni"
                    : "bg-expense-soft text-expense"
              }`}
            >
              {sw.closing.difference}:{" "}
              {difference === 0
                ? sw.closing.exact
                : difference > 0
                  ? sw.closing.extra(difference)
                  : sw.closing.short(-difference)}
            </p>
          )}

          <Field label={sw.common.note}>
            {(id) => <TextInput id={id} value={note} onChange={(e) => setNote(e.target.value)} />}
          </Field>

          <ErrorList errors={errors} />
          <PrimaryButton type="submit" disabled={busy} className="mt-6">
            {sw.closing.save}
          </PrimaryButton>
        </form>
      )}

      <SectionTitle>{sw.closing.past}</SectionTitle>
      {view.past.length === 0 ? (
        <EmptyState>{sw.common.nothingFound}</EmptyState>
      ) : (
        <Sheet>
          {view.past.map((r) => (
            <RecordCard key={r.id} record={r} variant="row" />
          ))}
        </Sheet>
      )}
      <p className="mt-4 text-center text-sm">
        <Link to="/records" search={{ type: "other" }} className="font-extrabold text-primary">
          {sw.common.seeAll}
        </Link>
      </p>
    </Page>
  );
}
