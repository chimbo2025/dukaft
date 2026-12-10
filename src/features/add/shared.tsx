import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Chips, Field, TextInput } from "@/components/form";
import { Initials } from "@/components/layout";
import { customerBalances, supplierBalances } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { cleanBarcode, findByBarcode } from "@/domain/products";
import { isLowStock, stockLevels } from "@/domain/stock";
import type { LedgerRecord, NewRecord, Product } from "@/domain/records";
import type { RecordError } from "@/domain/validation";
import { recordErrorText, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useSyncRole } from "@/sync/provider";
import { useLedger, useToday } from "@/store/ledger";
import { ScanButton } from "./BarcodeScanner";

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
        <p className="mt-2 rounded-3xl bg-deni-soft p-3 text-sm font-bold text-deni">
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
        <div className="sheet mt-1 flex items-center gap-3 rounded-[18px] p-2 pr-3 ring-2 ring-ring">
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
                  className="sheet flex min-h-14 w-full items-center gap-3 rounded-[18px] p-2 pr-4 text-left"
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
                  className="flex min-h-14 w-full items-center gap-2 rounded-[18px] border-2 border-dashed border-primary px-4 text-left text-base font-bold text-primary"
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
    <p className={cn("mt-4 rounded-3xl bg-accent p-3 text-sm font-bold text-accent-foreground")}>
      {sw.add.correcting}
    </p>
  ) : (
    <span className="sr-only">{title}</span>
  );
}

/**
 * Optional product choice for a sale or a stock purchase: tap a product to
 * pick it (tap again to drop it), then say how many. The form decides what
 * picking fills in (docs/10-products.md).
 */
export function ProductPicker({
  value,
  quantity,
  onPick,
  onQuantity,
}: {
  value: string;
  quantity: string;
  onPick: (product: Product | null) => void;
  onQuantity: (quantity: string) => void;
}) {
  const { products, records } = useLedger();
  const stock = useMemo(() => stockLevels(products, records), [products, records]);
  // A product hidden since the record was made stays pickable on that record.
  const choices = products
    .filter((p) => !p.archivedAt || p.id === value)
    .sort((a, b) => a.name.localeCompare(b.name));
  const [code, setCode] = useState("");
  const [missing, setMissing] = useState<string | null>(null);
  const [badCode, setBadCode] = useState(false);
  const mayAdd = useSyncRole() !== "employee";
  if (choices.length === 0) return null;

  /** One lookup for the camera, a handheld scanner and typing. */
  function lookup(text: string) {
    setMissing(null);
    setBadCode(false);
    const clean = cleanBarcode(text);
    if (!clean) {
      if (text.trim()) setBadCode(true);
      return;
    }
    const found = findByBarcode(products, clean);
    if (found) {
      setCode("");
      onPick(found);
    } else {
      setMissing(clean);
    }
  }

  return (
    <div className="mt-4">
      <Field label={sw.barcode.find} hint={sw.barcode.findHint}>
        {(id, describedBy) => (
          <div className="flex gap-2">
            <TextInput
              id={id}
              aria-describedby={describedBy}
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  lookup(code);
                }
              }}
            />
            <button
              type="button"
              onClick={() => lookup(code)}
              className="min-h-12 shrink-0 rounded-2xl bg-muted px-4 text-sm font-bold text-foreground"
            >
              {sw.barcode.findButton}
            </button>
            <ScanButton
              onCode={(c) => {
                setCode(c);
                lookup(c);
              }}
            />
          </div>
        )}
      </Field>
      {badCode && <p className="mt-2 text-sm text-deni">{sw.barcode.badCode}</p>}
      {missing && (
        <p className="mt-2 text-sm font-bold text-muted-foreground">
          {sw.barcode.notFound(missing)}{" "}
          {mayAdd && (
            <Link to="/products" search={{ barcode: missing }} className="text-primary underline">
              {sw.barcode.addWithCode}
            </Link>
          )}
        </p>
      )}
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.products.pick}</p>
      <div
        role="radiogroup"
        aria-label={sw.products.pick}
        className="no-scrollbar -mx-[18px] mt-1 flex gap-2 overflow-x-auto px-[18px] pb-1"
      >
        {choices.map((p) => {
          const on = p.id === value;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(on ? null : p)}
              className={cn(
                "min-h-14 shrink-0 rounded-2xl border px-4 py-2 text-left",
                on ? "border-primary bg-primary/10" : "float border-border",
              )}
            >
              <span className="block text-sm font-extrabold text-foreground">{p.name}</span>
              {(p.price !== undefined || stock.has(p.id)) && (
                <span className="block text-xs font-bold text-muted-foreground">
                  {[
                    p.price !== undefined ? formatTsh(p.price) : null,
                    stock.has(p.id) ? sw.products.stockLeft(stock.get(p.id)!, p.unit) : null,
                    isLowStock(p, stock) ? sw.products.low : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {value && (
        <Field label={sw.products.quantity}>
          {(id) => (
            <TextInput
              id={id}
              inputMode="numeric"
              autoComplete="off"
              value={quantity}
              onChange={(e) => onQuantity(e.target.value.replace(/\D/g, "").slice(0, 7))}
            />
          )}
        </Field>
      )}
    </div>
  );
}

/**
 * Optional supplier choice for a stock purchase: tap one to pick it (tap again
 * to drop it), or add a new one by name. Owners and managers only; the form
 * decides when to show it (docs/12-units-and-suppliers.md).
 */
export function SupplierPicker({
  value,
  onChange,
  label = sw.suppliers.choose,
  hint,
}: {
  value: string;
  onChange: (supplierId: string) => void;
  label?: string;
  hint?: string | undefined;
}) {
  const { suppliers, records, ledger } = useLedger();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const balances = useMemo(() => supplierBalances(records), [records]);
  const choices = [...suppliers].sort((a, b) => a.name.localeCompare(b.name));

  async function addNew() {
    const result = await ledger.addSupplier({ name, phone: "" });
    if (result.ok) {
      setName("");
      setError(undefined);
      onChange(result.value.id);
    } else {
      setError(
        result.error === "name_required"
          ? sw.suppliers.nameRequired
          : result.error === "duplicate_name"
            ? sw.suppliers.duplicateName
            : customerErrorText[result.error],
      );
    }
  }

  return (
    <div className="mt-4">
      <p className="text-sm font-bold text-muted-foreground">{label}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {choices.length > 0 && (
        <div
          role="radiogroup"
          aria-label={label}
          className="no-scrollbar -mx-[18px] mt-1 flex gap-2 overflow-x-auto px-[18px] pb-1"
        >
          {choices.map((s) => {
            const on = s.id === value;
            const owed = balances.get(s.id) ?? 0;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onChange(on ? "" : s.id)}
                className={cn(
                  "min-h-14 shrink-0 rounded-2xl border px-4 py-2 text-left",
                  on ? "border-primary bg-primary/10" : "float border-border",
                )}
              >
                <span className="block text-sm font-extrabold text-foreground">{s.name}</span>
                {owed > 0 && (
                  <span className="block text-xs font-bold text-muted-foreground">
                    {sw.suppliers.owedAmount(owed)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {!value && (
        <Field label={sw.suppliers.addInline} error={error}>
          {(id, describedBy) => (
            <div className="flex gap-2">
              <TextInput
                id={id}
                aria-describedby={describedBy}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={sw.suppliers.namePlaceholder}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => void addNew()}
                className="min-h-12 shrink-0 rounded-xl bg-muted px-4 text-sm font-extrabold text-primary"
              >
                {sw.nav.add}
              </button>
            </div>
          )}
        </Field>
      )}
    </div>
  );
}
