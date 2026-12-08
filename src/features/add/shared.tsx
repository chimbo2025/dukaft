import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Chips, Field, TextInput } from "@/components/form";
import { Initials } from "@/components/layout";
import { customerBalances } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import type { LedgerRecord, NewRecord } from "@/domain/records";
import type { RecordError } from "@/domain/validation";
import { recordErrorText, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useLedger, useToday } from "@/store/ledger";

/** Date choice with one-tap Leo and Jana, and a picker for older dates. */
export function DateField({
  value,
  onChange,
}: {
  value: string;
  onChange: (date: string) => void;
}) {
  const { today, yesterday } = useToday();
  const { records } = useLedger();
  const choice = value === today ? "today" : value === yesterday ? "yesterday" : "other";
  const [showPicker, setShowPicker] = useState(choice === "other");
  const closed = records.some(
    (r) => r.type === "dayClosing" && r.voidedAt === undefined && r.businessDate >= value,
  );

  return (
    <div className="mt-4">
      <p className="text-sm font-bold text-muted-foreground">{sw.common.date}</p>
      <div className="mt-1">
        <Chips
          label={sw.common.date}
          value={showPicker ? "other" : choice}
          onChange={(c) => {
            if (c === "today") onChange(today);
            if (c === "yesterday") onChange(yesterday);
            setShowPicker(c === "other");
          }}
          options={[
            { value: "today", label: sw.common.today },
            { value: "yesterday", label: sw.common.yesterday },
            { value: "other", label: sw.common.otherDate },
          ]}
        />
      </div>
      {showPicker && (
        <TextInput
          type="date"
          aria-label={sw.common.otherDate}
          value={value}
          max={today}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2"
        />
      )}
      {closed && (
        <p className="mt-2 rounded-2xl bg-deni-soft p-3 text-sm font-bold text-deni">
          {sw.add.closedDayWarning}
        </p>
      )}
    </div>
  );
}

/** Pick an existing customer, or add one by typing a new name. */
export function CustomerPicker({
  value,
  onChange,
  onlyDebtors = false,
  error,
}: {
  value: string;
  onChange: (customerId: string) => void;
  onlyDebtors?: boolean;
  error?: string | undefined;
}) {
  const { customers, records, ledger } = useLedger();
  const [query, setQuery] = useState("");
  const [addError, setAddError] = useState<string>();
  const balances = useMemo(() => customerBalances(records), [records]);
  const selected = customers.find((c) => c.id === value);

  const matches = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return customers
      .filter((c) => !onlyDebtors || (balances.get(c.id) ?? 0) > 0)
      .filter((c) => !q || c.name.toLocaleLowerCase().includes(q) || (c.phone ?? "").includes(q))
      .sort(
        (a, b) =>
          (balances.get(b.id) ?? 0) - (balances.get(a.id) ?? 0) || a.name.localeCompare(b.name),
      )
      .slice(0, 6);
  }, [customers, balances, query, onlyDebtors]);

  if (selected) {
    const balance = balances.get(selected.id) ?? 0;
    return (
      <div className="mt-4">
        <p className="text-sm font-bold text-muted-foreground">{sw.customers.name}</p>
        <div className="mt-1 flex items-center gap-3 rounded-2xl border border-primary bg-card p-3">
          <Initials name={selected.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-extrabold text-foreground">{selected.name}</p>
            <p className="text-sm text-muted-foreground">
              {balance > 0 ? sw.repayment.owes(balance) : sw.customers.clear}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange("")}
            className="min-h-12 rounded-xl px-3 text-sm font-extrabold text-primary"
          >
            {sw.common.edit}
          </button>
        </div>
      </div>
    );
  }

  const trimmed = query.trim();
  const exact = customers.some((c) => c.name.toLocaleLowerCase() === trimmed.toLocaleLowerCase());

  return (
    <Field label={sw.customers.choose} error={addError ?? error}>
      {(id, describedBy) => (
        <div>
          <TextInput
            id={id}
            aria-describedby={describedBy}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setAddError(undefined);
            }}
            placeholder={sw.customers.searchPlaceholder}
            autoComplete="off"
          />
          <ul className="mt-2 space-y-2">
            {matches.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onChange(c.id)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-card p-2 text-left shadow-sm"
                >
                  <Initials name={c.name} className="h-10 w-10" />
                  <span className="min-w-0 flex-1 truncate text-base font-bold text-foreground">
                    {c.name}
                  </span>
                  {(balances.get(c.id) ?? 0) > 0 && (
                    <span className="pr-2 text-sm font-extrabold text-deni">
                      {formatTsh(balances.get(c.id) ?? 0)}
                    </span>
                  )}
                </button>
              </li>
            ))}
            {onlyDebtors && matches.length === 0 && !trimmed && (
              <li className="p-2 text-sm text-muted-foreground">{sw.repayment.noDebtors}</li>
            )}
            {!onlyDebtors && trimmed && !exact && (
              <li>
                <button
                  type="button"
                  onClick={async () => {
                    const result = await ledger.addCustomer({ name: trimmed, phone: "" });
                    if (result.ok) {
                      onChange(result.value.id);
                      setQuery("");
                    } else {
                      setAddError(customerErrorText[result.error]);
                    }
                  }}
                  className="flex min-h-14 w-full items-center gap-2 rounded-2xl border-2 border-dashed border-primary px-4 text-left text-base font-extrabold text-primary"
                >
                  + {sw.customers.add}: “{trimmed}”
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </Field>
  );
}

export const customerErrorText = {
  name_required: sw.customers.nameRequired,
  phone_invalid: sw.customers.phoneInvalid,
  duplicate_name: sw.customers.duplicateName,
  not_found: sw.customers.notFound,
} as const;

/** Error codes to Swahili, without repeats. */
export function errorTexts(errors: readonly RecordError[]): string[] {
  return [...new Set(errors.map((e) => recordErrorText[e]))];
}

/**
 * Saves a new record, or a correction when `replaces` is set (then it opens
 * the corrected record). Returns Swahili error texts, or an empty list after
 * a successful save, so the form can reset or move on.
 */
export function useSaveRecord(replaces: LedgerRecord | undefined) {
  const { ledger } = useLedger();
  const navigate = useNavigate();

  return async (draft: NewRecord): Promise<string[]> => {
    try {
      if (replaces) {
        const result = await ledger.correctRecord(replaces.id, draft, sw.records.correctionReason);
        if (!result.ok) {
          return Array.isArray(result.error) ? errorTexts(result.error) : [sw.records.notFound];
        }
        toast.success(sw.common.saved);
        await navigate({ to: "/records/$id", params: { id: result.value.id }, replace: true });
        return [];
      }
      const result = await ledger.addRecord(draft);
      if (!result.ok) return errorTexts(result.error);
      toast.success(sw.common.saved);
      return [];
    } catch (error) {
      console.error(error);
      return [sw.errors.saveFailed];
    }
  };
}

export function FormIntro({ title, correcting }: { title: string; correcting: boolean }) {
  return correcting ? (
    <p className={cn("mt-4 rounded-2xl bg-accent p-3 text-sm font-bold text-accent-foreground")}>
      {sw.add.correcting}
    </p>
  ) : (
    <span className="sr-only">{title}</span>
  );
}
