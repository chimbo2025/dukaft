import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ErrorList,
  Field,
  MoneyInput,
  PrimaryButton,
  Segmented,
  TextInput,
} from "@/components/form";
import { customerBalance, supplierBalance } from "@/domain/ledger";
import { readQuantity } from "@/domain/products";
import { stockLevels } from "@/domain/stock";
import { formatTsh, parseAmount } from "@/domain/money";
import type {
  NewRecord,
  Expense,
  ExpenseCategory,
  LedgerRecord,
  Method,
  OpeningDebt,
  Product,
  Repayment,
  Sale,
  StockCount,
  SupplierPayment,
  Transfer,
  Withdrawal,
} from "@/domain/records";
import { amountErrorText, recordErrorText, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { useLedger, useToday } from "@/store/ledger";
import { useSyncRole } from "@/sync/provider";
import {
  CustomerPicker,
  DateField,
  FormIntro,
  ProductPicker,
  SupplierPicker,
  useSaveRecord,
} from "./shared";

export type FormProps<T extends LedgerRecord> = {
  /** The voided record this form corrects, if any. */
  replaces?: T | undefined;
  /** Values to start from without correcting anything: a draft from the entry assistant. */
  prefill?: Partial<T> | undefined;
  customerId?: string | undefined;
  onDone: () => void;
  /** Called with what was saved. */
  onSaved?: ((record: NewRecord) => void) | undefined;
};

const digits = (n: number | undefined) => (n ? String(n) : "");
const methodOptions = [
  { value: "cash", label: sw.methods.cash },
  { value: "mobile", label: sw.methods.mobile },
] as const satisfies readonly { value: Method; label: string }[];

function FormShell({
  onSubmit,
  errors,
  busy,
  children,
}: {
  onSubmit: () => Promise<void>;
  errors: string[];
  busy: boolean;
  children: ReactNode;
}) {
  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void onSubmit();
      }}
    >
      {children}
      <ErrorList errors={errors} />
      <PrimaryButton type="submit" disabled={busy} className="mt-6">
        {sw.common.save}
      </PrimaryButton>
    </form>
  );
}

/** Wraps saving with busy state and error display. */
function useSubmit(replaces: LedgerRecord | undefined, onSaved?: (record: NewRecord) => void) {
  const save = useSaveRecord(replaces);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async (build: () => Parameters<typeof save>[0] | string[], onSuccess: () => void) => {
    const draft = build();
    if (Array.isArray(draft)) {
      setErrors(draft);
      return;
    }
    setBusy(true);
    try {
      const result = await save(draft);
      setErrors(result);
      if (result.length === 0) onSaved?.(draft);
      if (result.length === 0 && !replaces) onSuccess();
    } finally {
      setBusy(false);
    }
  };
  return { errors, busy, run };
}

function amountOrError(value: string, errors: string[]): number {
  const parsed = parseAmount(value);
  if (!parsed.ok) {
    errors.push(amountErrorText[parsed.error]);
    return 0;
  }
  return parsed.value;
}

type Pay = "cash" | "mobile" | "credit" | "part";

function paymentOf(sale: Partial<Sale> | undefined): Pay {
  if (!sale || sale.total === undefined) return "cash";
  if (sale.paidCash === sale.total) return "cash";
  if (sale.paidMobile === sale.total) return "mobile";
  if (sale.paidCash === 0 && sale.paidMobile === 0) return "credit";
  return "part";
}

export function SaleForm({
  replaces,
  prefill,
  onSaved,
  customerId,
  onDone,
  credit,
}: FormProps<Sale> & { credit?: boolean }) {
  const { records, products } = useLedger();
  const { today } = useToday();
  const start = replaces ?? prefill;
  const [description, setDescription] = useState(start?.description ?? "");
  const [total, setTotal] = useState(digits(start?.total));
  const [pay, setPay] = useState<Pay>(credit ? "credit" : paymentOf(start));
  const [paidCash, setPaidCash] = useState(digits(start?.paidCash));
  const [paidMobile, setPaidMobile] = useState(digits(start?.paidMobile));
  const [customer, setCustomer] = useState(start?.customerId ?? customerId ?? "");
  const [productId, setProductId] = useState(start?.productId ?? "");
  const [quantity, setQuantity] = useState(start?.quantity ? String(start.quantity) : "");
  /** True while the total is the product's price × quantity, so a new quantity updates it. */
  const [totalFollows, setTotalFollows] = useState(false);
  const [date, setDate] = useState(start?.businessDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);
  const descriptionRef = useRef<HTMLInputElement>(null);

  // Frequent items with their latest price, for one-tap entry.
  const quick = useMemo(() => {
    const seen = new Map<string, { count: number; total: number; at: string }>();
    for (const r of records) {
      if (r.type !== "sale" || r.voidedAt !== undefined) continue;
      const prev = seen.get(r.description);
      const newer = !prev || r.createdAt > prev.at;
      seen.set(r.description, {
        count: (prev?.count ?? 0) + 1,
        total: newer ? r.total : prev.total,
        at: newer ? r.createdAt : prev.at,
      });
    }
    return [...seen.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 6);
  }, [records]);

  const totalValue = parseAmount(total);
  const partPaid =
    (parseAmount(paidCash).ok ? Number(paidCash) : 0) +
    (parseAmount(paidMobile).ok ? Number(paidMobile) : 0);
  const unpaid =
    pay === "credit"
      ? totalValue.ok
        ? totalValue.value
        : 0
      : pay === "part" && totalValue.ok
        ? totalValue.value - partPaid
        : 0;

  const pickProduct = (product: Product | null) => {
    setProductId(product?.id ?? "");
    setQuantity(product ? "1" : "");
    if (!product) return setTotalFollows(false);
    setDescription(product.name);
    if (product.price !== undefined) setTotal(String(product.price));
    setTotalFollows(product.price !== undefined);
  };
  const changeQuantity = (next: string) => {
    setQuantity(next);
    const price = products.find((p) => p.id === productId)?.price;
    const n = readQuantity(next);
    if (totalFollows && price !== undefined && n !== null) setTotal(String(price * n));
  };

  const submit = () =>
    run(
      () => {
        const errs: string[] = [];
        if (!description.trim()) errs.push(sw.sale.itemRequired);
        const howMany = productId ? readQuantity(quantity) : null;
        if (productId && howMany === null) errs.push(recordErrorText.quantity_invalid);
        const amount = amountOrError(total, errs);
        const optional = (v: string) => (v ? amountOrError(v, errs) : 0);
        const paid =
          pay === "cash"
            ? { paidCash: amount, paidMobile: 0 }
            : pay === "mobile"
              ? { paidCash: 0, paidMobile: amount }
              : pay === "credit"
                ? { paidCash: 0, paidMobile: 0 }
                : { paidCash: optional(paidCash), paidMobile: optional(paidMobile) };
        const needsCustomer = pay === "credit" || pay === "part";
        if (needsCustomer && !customer) errs.push(sw.customers.chooseRequired);
        if (errs.length) return errs;
        return {
          type: "sale",
          businessDate: date,
          description: description.trim(),
          total: amount,
          ...paid,
          ...(needsCustomer && customer ? { customerId: customer } : {}),
          ...(productId && howMany !== null ? { productId, quantity: howMany } : {}),
        };
      },
      () => {
        if (customerId) return onDone();
        setProductId("");
        setQuantity("");
        setTotalFollows(false);
        setDescription("");
        setTotal("");
        setPaidCash("");
        setPaidMobile("");
        setCustomer("");
        setPay("cash");
        descriptionRef.current?.focus();
      },
    );

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.sale.title} correcting={!!replaces} />
      {!replaces && quick.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-bold text-muted-foreground">{sw.sale.quickPick}</p>
          <div className="no-scrollbar -mx-[18px] mt-1 flex gap-2 overflow-x-auto px-[18px] pb-1">
            {quick.map(([name, q]) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setDescription(name);
                  setTotal(String(q.total));
                }}
                className="float min-h-14 shrink-0 rounded-2xl border border-border px-4 py-2 text-left"
              >
                <span className="block text-sm font-extrabold text-foreground">{name}</span>
                <span className="block text-xs font-bold text-muted-foreground">
                  {formatTsh(q.total)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      <ProductPicker
        value={productId}
        quantity={quantity}
        onPick={pickProduct}
        onQuantity={changeQuantity}
      />
      <Field label={sw.sale.item}>
        {(id) => (
          <TextInput
            id={id}
            ref={descriptionRef}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={sw.sale.itemPlaceholder}
            enterKeyHint="next"
            autoComplete="off"
          />
        )}
      </Field>
      <Field label={sw.sale.total}>
        {(id) => (
          <MoneyInput
            id={id}
            value={total}
            onChange={(v) => {
              setTotal(v);
              setTotalFollows(false);
            }}
            placeholder="6,400"
          />
        )}
      </Field>

      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.sale.payment}</p>
      <div className="mt-1">
        <Segmented<Pay>
          label={sw.sale.payment}
          value={pay}
          onChange={setPay}
          columns={4}
          options={[
            { value: "cash", label: sw.sale.payCash },
            { value: "mobile", label: sw.sale.payMobile },
            {
              value: "credit",
              label: sw.sale.payCredit,
              activeClass: "bg-gold text-gold-foreground",
            },
            { value: "part", label: sw.sale.payPart, activeClass: "bg-gold text-gold-foreground" },
          ]}
        />
      </div>

      {pay === "part" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={sw.sale.paidCash}>
            {(id) => <MoneyInput id={id} value={paidCash} onChange={setPaidCash} placeholder="0" />}
          </Field>
          <Field label={sw.sale.paidMobile}>
            {(id) => (
              <MoneyInput id={id} value={paidMobile} onChange={setPaidMobile} placeholder="0" />
            )}
          </Field>
        </div>
      )}

      {(pay === "credit" || pay === "part") && (
        <>
          {unpaid > 0 && (
            <p className="mt-3 rounded-3xl bg-deni-soft p-3 text-base font-extrabold text-deni">
              {sw.sale.unpaid(unpaid)}
            </p>
          )}
          <CustomerPicker value={customer} onChange={setCustomer} />
        </>
      )}

      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

export function RepaymentForm({
  replaces,
  prefill,
  onSaved,
  customerId,
  onDone,
}: FormProps<Repayment>) {
  const { records } = useLedger();
  const { today } = useToday();
  const start = replaces ?? prefill;
  const [customer, setCustomer] = useState(start?.customerId ?? customerId ?? "");
  const [amount, setAmount] = useState(digits(start?.amount));
  const [method, setMethod] = useState<Method>(start?.method ?? "cash");
  const [date, setDate] = useState(start?.businessDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);
  // When correcting, the original repayment no longer counts against the balance.
  const balance = useMemo(
    () =>
      customer
        ? customerBalance(
            records.filter((r) => r.id !== replaces?.id),
            customer,
          )
        : 0,
    [records, customer, replaces],
  );

  const submit = () =>
    run(() => {
      const errs: string[] = [];
      if (!customer) errs.push(sw.customers.chooseRequired);
      const value = amountOrError(amount, errs);
      if (errs.length) return errs;
      return { type: "repayment", businessDate: date, customerId: customer, amount: value, method };
    }, onDone);

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.repayment.title} correcting={!!replaces} />
      <CustomerPicker value={customer} onChange={setCustomer} onlyDebtors={!replaces} />
      <Field label={sw.common.amount}>
        {(id) => <MoneyInput id={id} value={amount} onChange={setAmount} placeholder="3,000" />}
      </Field>
      {balance > 0 && (
        <button
          type="button"
          onClick={() => setAmount(String(balance))}
          className="mt-2 min-h-11 rounded-xl bg-sale-soft px-4 text-sm font-bold text-sale"
        >
          {sw.repayment.payAll}: {formatTsh(balance)}
        </button>
      )}
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.expense.paidWith}</p>
      <div className="mt-1">
        <Segmented
          label={sw.expense.paidWith}
          value={method}
          onChange={setMethod}
          options={methodOptions}
        />
      </div>
      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

export function OpeningDebtForm({
  replaces,
  prefill,
  onSaved,
  customerId,
  onDone,
}: FormProps<OpeningDebt>) {
  const { shop } = useLedger();
  const { today } = useToday();
  const start = replaces ?? prefill;
  const [customer, setCustomer] = useState(start?.customerId ?? customerId ?? "");
  const [amount, setAmount] = useState(digits(start?.amount));
  const [date, setDate] = useState(start?.businessDate ?? shop?.openingDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);

  const submit = () =>
    run(() => {
      const errs: string[] = [];
      if (!customer) errs.push(sw.customers.chooseRequired);
      const value = amountOrError(amount, errs);
      if (errs.length) return errs;
      return { type: "openingDebt", businessDate: date, customerId: customer, amount: value };
    }, onDone);

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.openingDebt.title} correcting={!!replaces} />
      <p className="mt-4 rounded-3xl bg-accent p-3 text-sm font-bold text-accent-foreground">
        {sw.openingDebt.hint}
      </p>
      <CustomerPicker value={customer} onChange={setCustomer} />
      <Field label={sw.common.amount}>
        {(id) => <MoneyInput id={id} value={amount} onChange={setAmount} placeholder="8,000" />}
      </Field>
      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

export function ExpenseForm({ replaces, prefill, onSaved, onDone }: FormProps<Expense>) {
  const { today } = useToday();
  const start = replaces ?? prefill;
  const [category, setCategory] = useState<ExpenseCategory>(start?.category ?? "running");
  const [description, setDescription] = useState(start?.description ?? "");
  const [amount, setAmount] = useState(digits(start?.amount));
  const [method, setMethod] = useState<Method>(start?.method ?? "cash");
  const [productId, setProductId] = useState(start?.productId ?? "");
  const [quantity, setQuantity] = useState(start?.quantity ? String(start.quantity) : "");
  const [amountFollows, setAmountFollows] = useState(false);
  const [supplierId, setSupplierId] = useState(start?.supplierId ?? "");
  const [owed, setOwed] = useState(digits(start?.owed));
  const [date, setDate] = useState(start?.businessDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);
  const { products } = useLedger();
  // Employees' phones cannot send suppliers, so the part is not offered to them.
  const maySupplier = useSyncRole() !== "employee";

  const pickProduct = (product: Product | null) => {
    setProductId(product?.id ?? "");
    setQuantity(product ? "1" : "");
    if (!product) return setAmountFollows(false);
    setDescription(product.name);
    if (product.cost !== undefined) setAmount(String(product.cost));
    setAmountFollows(product.cost !== undefined);
  };
  const changeQuantity = (next: string) => {
    setQuantity(next);
    const cost = products.find((p) => p.id === productId)?.cost;
    const n = readQuantity(next);
    if (amountFollows && cost !== undefined && n !== null) setAmount(String(cost * n));
  };

  const submit = () =>
    run(() => {
      const errs: string[] = [];
      if (!description.trim()) errs.push(sw.common.descriptionRequired);
      const value = amountOrError(amount, errs);
      const named = category === "stock" && productId !== "";
      const howMany = named ? readQuantity(quantity) : null;
      if (named && howMany === null) errs.push(recordErrorText.quantity_invalid);
      const credit = category === "stock" && maySupplier;
      let owedValue = 0;
      if (credit && owed.trim() !== "") {
        const parsed = parseAmount(owed);
        if (parsed.ok) owedValue = parsed.value;
        else if (parsed.error !== "zero") errs.push(amountErrorText[parsed.error]);
      }
      if (credit && owedValue > 0 && !supplierId) errs.push(sw.suppliers.needsSupplier);
      if (credit && owedValue > value) errs.push(sw.suppliers.owedTooBig);
      if (errs.length) return errs;
      return {
        type: "expense",
        businessDate: date,
        description: description.trim(),
        amount: value,
        method,
        category,
        ...(named && howMany !== null ? { productId, quantity: howMany } : {}),
        ...(credit && supplierId ? { supplierId } : {}),
        ...(credit && owedValue > 0 ? { owed: owedValue } : {}),
      };
    }, onDone);

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.expense.title} correcting={!!replaces} />
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.expense.category}</p>
      <div className="mt-1">
        <Segmented
          label={sw.expense.category}
          value={category}
          onChange={setCategory}
          options={[
            { value: "running", label: sw.expenseCategories.running },
            { value: "stock", label: sw.expenseCategories.stock },
          ]}
        />
      </div>
      {category === "stock" && (
        <ProductPicker
          value={productId}
          quantity={quantity}
          onPick={pickProduct}
          onQuantity={changeQuantity}
        />
      )}
      <Field label={sw.common.description}>
        {(id) => (
          <TextInput
            id={id}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              category === "stock" ? sw.expense.stockPlaceholder : sw.expense.descriptionPlaceholder
            }
          />
        )}
      </Field>
      <Field label={sw.common.amount}>
        {(id) => (
          <MoneyInput
            id={id}
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setAmountFollows(false);
            }}
            placeholder="10,000"
          />
        )}
      </Field>
      {category === "stock" && maySupplier && (
        <>
          <SupplierPicker value={supplierId} onChange={setSupplierId} />
          {supplierId && (
            <Field label={sw.suppliers.notPaidYet}>
              {(id) => (
                <>
                  <MoneyInput id={id} value={owed} onChange={setOwed} placeholder="30,000" />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {sw.suppliers.notPaidYetHint}
                  </p>
                </>
              )}
            </Field>
          )}
        </>
      )}
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.expense.paidWith}</p>
      <div className="mt-1">
        <Segmented
          label={sw.expense.paidWith}
          value={method}
          onChange={setMethod}
          options={methodOptions}
        />
      </div>
      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

export function SupplierPaymentForm({
  replaces,
  prefill,
  onSaved,
  supplierId: given,
  onDone,
}: FormProps<SupplierPayment> & { supplierId?: string | undefined }) {
  const { records } = useLedger();
  const { today } = useToday();
  const start = replaces ?? prefill;
  const [supplier, setSupplier] = useState(start?.supplierId ?? given ?? "");
  const [amount, setAmount] = useState(digits(start?.amount));
  const [method, setMethod] = useState<Method>(start?.method ?? "cash");
  const [date, setDate] = useState(start?.businessDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);
  // When correcting, the original payment no longer counts against what is owed.
  const owing = useMemo(
    () =>
      supplier
        ? supplierBalance(
            records.filter((r) => r.id !== replaces?.id),
            supplier,
          )
        : 0,
    [records, supplier, replaces],
  );

  const submit = () =>
    run(() => {
      const errs: string[] = [];
      if (!supplier) errs.push(sw.suppliers.chooseRequired);
      const value = amountOrError(amount, errs);
      if (errs.length) return errs;
      return {
        type: "supplierPayment",
        businessDate: date,
        supplierId: supplier,
        amount: value,
        method,
      };
    }, onDone);

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.suppliers.payTitle} correcting={!!replaces} />
      <SupplierPicker
        value={supplier}
        onChange={setSupplier}
        label={sw.suppliers.title}
        hint={supplier ? sw.suppliers.owedAmount(Math.max(owing, 0)) : undefined}
      />
      <Field label={sw.common.amount}>
        {(id) => <MoneyInput id={id} value={amount} onChange={setAmount} placeholder="5,000" />}
      </Field>
      {owing > 0 && (
        <button
          type="button"
          onClick={() => setAmount(String(owing))}
          className="mt-2 min-h-11 rounded-xl bg-sale-soft px-4 text-sm font-bold text-sale"
        >
          {sw.suppliers.payAll}: {formatTsh(owing)}
        </button>
      )}
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.expense.paidWith}</p>
      <div className="mt-1">
        <Segmented
          label={sw.expense.paidWith}
          value={method}
          onChange={setMethod}
          options={methodOptions}
        />
      </div>
      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

export function HouseholdForm({ replaces, prefill, onSaved, onDone }: FormProps<Withdrawal>) {
  const { today } = useToday();
  const start = replaces ?? prefill;
  const [form, setForm] = useState<"money" | "goods">(start?.form ?? "money");
  const [description, setDescription] = useState(start?.description ?? "");
  const [amount, setAmount] = useState(digits(start?.amount));
  const [method, setMethod] = useState<Method>(
    start?.form === "money" && start.method ? start.method : "cash",
  );
  const [date, setDate] = useState(start?.businessDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);

  const submit = () =>
    run(() => {
      const errs: string[] = [];
      if (!description.trim()) errs.push(sw.common.descriptionRequired);
      const value = amountOrError(amount, errs);
      if (errs.length) return errs;
      const base = {
        type: "withdrawal" as const,
        businessDate: date,
        description: description.trim(),
        amount: value,
      };
      return form === "money" ? { ...base, form, method } : { ...base, form };
    }, onDone);

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.household.title} correcting={!!replaces} />
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.household.form}</p>
      <div className="mt-1">
        <Segmented
          label={sw.household.form}
          value={form}
          onChange={setForm}
          options={[
            { value: "money", label: sw.household.money },
            { value: "goods", label: sw.household.goods },
          ]}
        />
      </div>
      <Field label={sw.common.description}>
        {(id) => (
          <TextInput
            id={id}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              form === "goods" ? sw.household.goodsPlaceholder : sw.household.descriptionPlaceholder
            }
          />
        )}
      </Field>
      <Field label={sw.common.amount} hint={form === "goods" ? sw.household.goodsHint : undefined}>
        {(id, describedBy) => (
          <MoneyInput
            id={id}
            aria-describedby={describedBy}
            value={amount}
            onChange={setAmount}
            placeholder="5,000"
          />
        )}
      </Field>
      {form === "money" && (
        <>
          <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.expense.paidWith}</p>
          <div className="mt-1">
            <Segmented
              label={sw.expense.paidWith}
              value={method}
              onChange={setMethod}
              options={methodOptions}
            />
          </div>
        </>
      )}
      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

export function TransferForm({ replaces, prefill, onSaved, onDone }: FormProps<Transfer>) {
  const { today } = useToday();
  const start = replaces ?? prefill;
  const [from, setFrom] = useState<Method>(start?.from ?? "cash");
  const [amount, setAmount] = useState(digits(start?.amount));
  const [date, setDate] = useState(start?.businessDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);

  const submit = () =>
    run(() => {
      const errs: string[] = [];
      const value = amountOrError(amount, errs);
      if (errs.length) return errs;
      return {
        type: "transfer",
        businessDate: date,
        amount: value,
        from,
        to: from === "cash" ? "mobile" : "cash",
      };
    }, onDone);

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.transfer.title} correcting={!!replaces} />
      <p className="mt-4 text-sm text-muted-foreground">{sw.transfer.hint}</p>
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.transfer.direction}</p>
      <div className="mt-1">
        <Segmented
          label={sw.transfer.direction}
          value={from}
          onChange={setFrom}
          options={[
            { value: "cash", label: sw.transfer.cashToMobile },
            { value: "mobile", label: sw.transfer.mobileToCash },
          ]}
        />
      </div>
      <Field label={sw.common.amount}>
        {(id) => <MoneyInput id={id} value={amount} onChange={setAmount} placeholder="20,000" />}
      </Field>
      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

/**
 * Counting the shelf (docs/11-stock-follow-ups.md): pick a product that keeps
 * a stock count, type what is on the shelf, see how far it is from what the
 * app expected. Owners and managers only.
 */
export function CountForm({ replaces, onSaved, onDone }: FormProps<StockCount>) {
  const { today } = useToday();
  const { products, records } = useLedger();
  const role = useSyncRole();
  const [productId, setProductId] = useState(replaces?.productId ?? "");
  const [counted, setCounted] = useState(replaces ? String(replaces.counted) : "");
  const [date, setDate] = useState(replaces?.businessDate ?? today);
  const { errors, busy, run } = useSubmit(replaces, onSaved);

  const levels = useMemo(() => stockLevels(products, records), [products, records]);
  // Correcting a count: compare with the stock as it was before the wrong one.
  const expected = (id: string) =>
    (levels.get(id) ?? 0) - (replaces && replaces.productId === id ? replaces.difference : 0);
  const choices = products
    .filter((p) => p.trackStock && (!p.archivedAt || p.id === productId))
    .sort((a, b) => a.name.localeCompare(b.name));

  if (role === "employee") {
    return <p className="mt-4 text-sm text-muted-foreground">{sw.web.roleNotAllowed}</p>;
  }
  if (choices.length === 0) {
    return <p className="mt-4 text-sm text-muted-foreground">{sw.stockCount.noProducts}</p>;
  }

  const found = readCount(counted);
  const difference = productId && found !== null ? found - expected(productId) : null;

  const submit = () =>
    run(() => {
      const errs: string[] = [];
      if (!productId) errs.push(sw.stockCount.chooseProduct);
      if (found === null) errs.push(recordErrorText.count_invalid);
      if (errs.length || found === null) return errs;
      return { type: "stockCount", businessDate: date, productId, counted: found };
    }, onDone);

  return (
    <FormShell onSubmit={submit} errors={errors} busy={busy}>
      <FormIntro title={sw.stockCount.title} correcting={!!replaces} />
      <p className="mt-4 text-sm font-bold text-muted-foreground">{sw.stockCount.product}</p>
      <div
        role="radiogroup"
        aria-label={sw.stockCount.product}
        className="no-scrollbar -mx-[18px] mt-1 flex gap-2 overflow-x-auto px-[18px] pb-1"
      >
        {choices.map((p) => {
          const on = p.id === productId;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!!replaces}
              onClick={() => setProductId(p.id)}
              className={cn(
                "min-h-14 shrink-0 rounded-2xl border px-4 py-2 text-left",
                on ? "border-primary bg-primary/10" : "float border-border",
              )}
            >
              <span className="block text-sm font-extrabold text-foreground">{p.name}</span>
              <span className="block text-xs font-bold text-muted-foreground">
                {sw.stockCount.expected(expected(p.id))}
              </span>
            </button>
          );
        })}
      </div>
      <Field label={sw.stockCount.counted}>
        {(id) => (
          <TextInput
            id={id}
            inputMode="numeric"
            autoComplete="off"
            value={counted}
            onChange={(e) => setCounted(e.target.value.replace(/\D/g, "").slice(0, 7))}
          />
        )}
      </Field>
      {difference !== null && (
        <p className="mt-3 rounded-3xl bg-accent p-3 text-base font-extrabold text-accent-foreground">
          {difference === 0
            ? sw.stockCount.same
            : difference > 0
              ? sw.stockCount.more(difference)
              : sw.stockCount.less(-difference)}
        </p>
      )}
      <DateField value={date} onChange={setDate} />
    </FormShell>
  );
}

/** What was typed as the count: a whole number from 0, or null. */
function readCount(text: string): number | null {
  return /^\d+$/.test(text) ? Number(text) : null;
}
