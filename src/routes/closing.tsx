import { ChevronDown } from "lucide-react";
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
      <PageHeader title={sw.closing.title} subtitle={formatDate(date)} back />

      {existing ? (
        <div className="mt-5 space-y-3">
          <p className="rounded-[18px] bg-sale-soft p-4 text-[15px] font-bold text-sale">
            {sw.closing.alreadyClosed}
          </p>
          <RecordCard record={existing} />
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <section className="hero mt-3 rounded-3xl p-4">
            <p className="text-[14px] font-bold">{sw.closing.expected}</p>
            <p className="mt-1 break-words text-[28px] font-extrabold leading-tight tabular-nums">
              {formatTsh(view.expected)}
            </p>
            <p className="mt-1.5 text-[13px] font-semibold">{sw.closing.expectedHint}</p>
          </section>

          <p className="mt-3 px-1 text-[13px] text-muted-foreground">{sw.closing.subtitle}</p>
          <details className="group sheet mt-3 rounded-[22px] px-4 py-1">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 text-[14.5px] font-bold text-foreground [&::-webkit-details-marker]:hidden">
              {sw.closing.breakdown}
              <ChevronDown
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <dl className="mb-2 divide-y divide-border text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-muted-foreground">{sw.closing.start}</dt>
                <dd className="font-bold tabular-nums">{formatTsh(view.start)}</dd>
              </div>
              {rows
                .filter(([, amount]) => amount > 0)
                .map(([label, amount, dir]) => (
                  <div key={label} className="flex justify-between py-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd
                      className={`font-bold tabular-nums ${dir === "in" ? "text-sale" : "text-expense"}`}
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
              className={`mt-3 rounded-[18px] p-4 text-[15px] font-bold ${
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
        <Link
          to="/records"
          search={{ type: "other" }}
          className="inline-flex min-h-11 items-center font-semibold text-primary"
        >
          {sw.common.seeAll}
        </Link>
      </p>
    </Page>
  );
}
