/**
 * Adds a record, or corrects one, through the server. One form for every
 * type except the day closing, which has its own page. The server checks
 * everything again with the phone's rules; this form only reads the amounts.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, MoneyInput, PrimaryButton, Segmented, TextInput } from "@/components/form";
import { businessDate } from "@/domain/dates";
import { parseAmount } from "@/domain/money";
import { cleanBarcode, findByBarcode, readQuantity } from "@/domain/products";
import type { ExpenseCategory, LedgerRecord, Method } from "@/domain/records";
import { amountErrorText, recordErrorText, sw } from "@/i18n/sw";
import {
  can,
  messagesOf,
  request,
  type ApiCustomer,
  type ApiProduct,
  type ApiSupplier,
  type ApiRecord,
  type WebShop,
  type WordsDraft,
} from "./api";
import {
  ErrorBox,
  WebButton,
  recordKeys,
  selectClass,
  useCustomers,
  useProducts,
  useSuppliers,
} from "./ui";

export const FORM_TYPES = [
  "sale",
  "repayment",
  "openingDebt",
  "expense",
  "withdrawal",
  "transfer",
  "stockCount",
  "supplierPayment",
] as const;
export type FormType = (typeof FORM_TYPES)[number];

type Pay = "cash" | "mobile" | "credit" | "part";

const methodOptions = [
  { value: "cash", label: sw.methods.cash },
  { value: "mobile", label: sw.methods.mobile },
] as const satisfies readonly { value: Method; label: string }[];

const digits = (n: number | undefined) => (n ? String(n) : "");

function paymentOf(r: LedgerRecord | undefined): Pay {
  if (!r || r.type !== "sale") return "cash";
  if (r.paidCash === r.total) return "cash";
  if (r.paidMobile === r.total) return "mobile";
  if (r.paidCash === 0 && r.paidMobile === 0) return "credit";
  return "part";
}

/** Form values for every type, filled from the record being corrected. */
function initialValues(r: LedgerRecord | undefined) {
  const v = {
    businessDate: r?.businessDate ?? businessDate(),
    description: r && "description" in r ? r.description : "",
    total: r?.type === "sale" ? digits(r.total) : "",
    amount: r && "amount" in r ? digits(r.amount) : "",
    pay: paymentOf(r),
    paidCash: r?.type === "sale" ? digits(r.paidCash) : "",
    paidMobile: r?.type === "sale" ? digits(r.paidMobile) : "",
    customerId: r && "customerId" in r ? (r.customerId ?? "") : "",
    productId: r && "productId" in r ? (r.productId ?? "") : "",
    supplierId: r && "supplierId" in r ? (r.supplierId ?? "") : "",
    owed: r?.type === "expense" && r.owed ? String(r.owed) : "",
    quantity: r && "quantity" in r && r.quantity ? String(r.quantity) : "",
    counted: r?.type === "stockCount" ? String(r.counted) : "",
    method: (r && "method" in r && r.method ? r.method : "cash") as Method,
    category: (r?.type === "expense" ? r.category : "running") as ExpenseCategory,
    form: (r?.type === "withdrawal" ? r.form : "money") as "money" | "goods",
    from: (r?.type === "transfer" ? r.from : "cash") as Method,
  };
  return v;
}

export function RecordForm({
  shop,
  type: startType,
  supplierId: startSupplier,
  correcting,
  draft,
  onDone,
}: {
  shop: WebShop;
  type?: FormType;
  /** The supplier a payment starts with. */
  supplierId?: string;
  /** A sentence the assistant read: the form starts from its draft. */
  draft?: WordsDraft;
  /** The record to correct; its type cannot change. */
  correcting?: ApiRecord;
  onDone: (record: ApiRecord) => void;
}) {
  const queryClient = useQueryClient();
  const customers = useCustomers(shop);
  const products = useProducts(shop);
  // Only owners and managers have suppliers; the server refuses them for employees.
  const maySupplier = can.correct(shop.role);
  const suppliers = useSuppliers(shop, maySupplier);
  /** True while the amount is the product's price (or cost) × quantity. */
  const [follows, setFollows] = useState(false);
  const [type, setType] = useState<FormType>(
    (correcting?.type as FormType | undefined) ??
      (draft?.answer.entry.type as FormType | undefined) ??
      startType ??
      "sale",
  );
  const [v, setV] = useState(() => ({
    ...initialValues(correcting ?? (draft?.answer.entry as LedgerRecord | undefined)),
    ...(startSupplier && !correcting ? { supplierId: startSupplier } : {}),
  }));
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const set =
    <K extends keyof typeof v>(key: K) =>
    (value: (typeof v)[K]) =>
      setV((old) => ({ ...old, [key]: value }));

  const save = useMutation({
    mutationFn: (record: Record<string, unknown>) =>
      correcting
        ? request<{ record: ApiRecord }>(`shops/${shop.id}/records/${correcting.id}/correct`, {
            body: { reason, record },
          }).then((r) => r.record)
        : request<ApiRecord>(`shops/${shop.id}/records`, { body: record }),
    onSuccess: async (record) => {
      await Promise.all(
        recordKeys(shop.id).map((key) => queryClient.invalidateQueries({ queryKey: key })),
      );
      toast.success(sw.common.saved);
      setErrors([]);
      if (draft) {
        // The sentence and what was saved, to train the model; failing here changes nothing.
        void request(`shops/${shop.id}/draft/examples`, {
          body: {
            text: draft.text,
            source: "web",
            reader: draft.answer.reader,
            draft: draft.answer.entry,
            entry: record,
          },
        }).catch(() => {});
      }
      if (!correcting)
        setV((old) => ({ ...initialValues(undefined), businessDate: old.businessDate }));
      onDone(record);
    },
    onError: (error) => setErrors(messagesOf(error)),
  });

  function build(): Record<string, unknown> | string[] {
    const problems: string[] = [];
    const amount = (text: string, allowZero = false) => {
      if (allowZero && (text === "" || text === "0")) return 0;
      const parsed = parseAmount(text);
      if (!parsed.ok) {
        problems.push(amountErrorText[parsed.error]);
        return 0;
      }
      return parsed.value;
    };
    const base = { type, businessDate: v.businessDate };
    let record: Record<string, unknown>;
    const addProduct = (target: Record<string, unknown>) => {
      if (!v.productId) return;
      const howMany = readQuantity(v.quantity);
      if (howMany === null) problems.push(recordErrorText.quantity_invalid);
      else Object.assign(target, { productId: v.productId, quantity: howMany });
    };
    switch (type) {
      case "sale": {
        const total = amount(v.total);
        const paidCash = v.pay === "cash" ? total : v.pay === "part" ? amount(v.paidCash, true) : 0;
        const paidMobile =
          v.pay === "mobile" ? total : v.pay === "part" ? amount(v.paidMobile, true) : 0;
        record = { ...base, description: v.description, total, paidCash, paidMobile };
        addProduct(record);
        if (v.customerId) record["customerId"] = v.customerId;
        else if (v.pay === "credit" || v.pay === "part") {
          problems.push(recordErrorText.credit_needs_customer);
        }
        break;
      }
      case "stockCount": {
        const found = /^\d+$/.test(v.counted) ? Number(v.counted) : null;
        if (!v.productId) problems.push(sw.stockCount.chooseProduct);
        if (found === null) problems.push(recordErrorText.count_invalid);
        record = { ...base, productId: v.productId, counted: found ?? 0 };
        break;
      }
      case "repayment":
        record = { ...base, customerId: v.customerId, amount: amount(v.amount), method: v.method };
        if (!v.customerId) problems.push(sw.customers.chooseRequired);
        break;
      case "openingDebt":
        record = { ...base, customerId: v.customerId, amount: amount(v.amount) };
        if (!v.customerId) problems.push(sw.customers.chooseRequired);
        break;
      case "expense":
        record = {
          ...base,
          description: v.description,
          amount: amount(v.amount),
          method: v.method,
          category: v.category,
        };
        if (v.category === "stock") {
          addProduct(record);
          if (maySupplier && v.supplierId) {
            record["supplierId"] = v.supplierId;
            if (v.owed.trim() !== "") {
              const owed = amount(v.owed, true);
              if (owed > 0) record["owed"] = owed;
            }
          } else if (maySupplier && v.owed.trim() !== "" && amount(v.owed, true) > 0) {
            problems.push(sw.suppliers.needsSupplier);
          }
        }
        break;
      case "supplierPayment":
        record = {
          ...base,
          supplierId: v.supplierId,
          amount: amount(v.amount),
          method: v.method,
        };
        if (!v.supplierId) problems.push(sw.suppliers.chooseRequired);
        break;
      case "withdrawal":
        record = { ...base, description: v.description, amount: amount(v.amount), form: v.form };
        if (v.form === "money") record["method"] = v.method;
        break;
      case "transfer":
        record = {
          ...base,
          amount: amount(v.amount),
          from: v.from,
          to: v.from === "cash" ? "mobile" : "cash",
        };
        break;
    }
    if (correcting && !reason.trim()) problems.push(sw.records.voidReasonRequired);
    return problems.length ? [...new Set(problems)] : record;
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = build();
    if (Array.isArray(result)) setErrors(result);
    else save.mutate(result);
  }

  const list = customers.data?.customers ?? [];
  const needsCustomer =
    type === "repayment" ||
    type === "openingDebt" ||
    (type === "sale" && (v.pay === "credit" || v.pay === "part"));
  const today = businessDate();

  return (
    <form noValidate onSubmit={submit}>
      {!correcting && (
        <Field label={sw.web.chooseType}>
          {(id) => (
            <select
              id={id}
              className={`${selectClass} w-full`}
              value={type}
              onChange={(e) => {
                setType(e.target.value as FormType);
                setErrors([]);
              }}
            >
              {FORM_TYPES.filter(
                (t) => (t !== "stockCount" && t !== "supplierPayment") || can.correct(shop.role),
              ).map((t) => (
                <option key={t} value={t}>
                  {sw.recordTypes[t]}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      {correcting && (
        <p className="mt-2 rounded-[18px] bg-accent p-3 text-sm font-bold text-accent-foreground">
          {sw.add.correcting}
        </p>
      )}

      {type === "stockCount" && (
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field label={sw.stockCount.product}>
            {(id) => (
              <select
                id={id}
                className={`${selectClass} w-full`}
                value={v.productId}
                disabled={!!correcting}
                onChange={(e) => set("productId")(e.target.value)}
              >
                <option value="">—</option>
                {(products.data?.products ?? [])
                  .filter((p) => p.trackStock && (!p.archivedAt || p.id === v.productId))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.stock !== undefined && ` (${sw.stockCount.expected(p.stock)})`}
                    </option>
                  ))}
              </select>
            )}
          </Field>
          <Field label={sw.stockCount.counted}>
            {(id) => (
              <TextInput
                id={id}
                inputMode="numeric"
                value={v.counted}
                onChange={(e) => set("counted")(e.target.value.replace(/\D/g, "").slice(0, 7))}
              />
            )}
          </Field>
        </div>
      )}

      {(type === "sale" || (type === "expense" && v.category === "stock")) && (
        <ProductSelect
          products={(products.data?.products ?? []).filter(
            (p) => !p.archivedAt || p.id === v.productId,
          )}
          value={v.productId}
          quantity={v.quantity}
          onPick={(p) => {
            const price = type === "sale" ? p?.price : p?.cost;
            setV((old) => ({
              ...old,
              productId: p?.id ?? "",
              quantity: p ? "1" : "",
              description: p ? p.name : old.description,
              ...(p && price !== undefined
                ? type === "sale"
                  ? { total: String(price) }
                  : { amount: String(price) }
                : {}),
            }));
            setFollows(p !== null && price !== undefined);
          }}
          onQuantity={(q) => {
            const p = products.data?.products.find((x) => x.id === v.productId);
            const price = type === "sale" ? p?.price : p?.cost;
            const n = readQuantity(q);
            setV((old) => ({
              ...old,
              quantity: q,
              ...(follows && price !== undefined && n !== null
                ? type === "sale"
                  ? { total: String(price * n) }
                  : { amount: String(price * n) }
                : {}),
            }));
          }}
        />
      )}

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Field label={sw.common.date}>
          {(id) => (
            <TextInput
              id={id}
              type="date"
              max={today}
              value={v.businessDate}
              onChange={(e) => set("businessDate")(e.target.value)}
            />
          )}
        </Field>

        {(type === "sale" || type === "expense" || type === "withdrawal") && (
          <Field label={type === "sale" ? sw.sale.item : sw.common.description}>
            {(id) => (
              <TextInput
                id={id}
                value={v.description}
                onChange={(e) => set("description")(e.target.value)}
                placeholder={
                  type === "sale"
                    ? sw.sale.itemPlaceholder
                    : type === "expense"
                      ? sw.expense.descriptionPlaceholder
                      : sw.household.descriptionPlaceholder
                }
              />
            )}
          </Field>
        )}

        {type === "sale" ? (
          <Field label={sw.sale.total}>
            {(id) => (
              <MoneyInput
                id={id}
                value={v.total}
                onChange={(x) => {
                  set("total")(x);
                  setFollows(false);
                }}
              />
            )}
          </Field>
        ) : type === "stockCount" ? null : (
          <Field label={sw.common.amount}>
            {(id) => (
              <MoneyInput
                id={id}
                value={v.amount}
                onChange={(x) => {
                  set("amount")(x);
                  setFollows(false);
                }}
              />
            )}
          </Field>
        )}
      </div>

      {type === "sale" && (
        <div className="mt-4">
          <p className="mb-1 px-1 text-[13px] text-muted-foreground">{sw.sale.payment}</p>
          <Segmented
            label={sw.sale.payment}
            value={v.pay}
            onChange={set("pay")}
            options={[
              { value: "cash", label: sw.sale.payCash },
              { value: "mobile", label: sw.sale.payMobile },
              { value: "credit", label: sw.sale.payCredit },
              { value: "part", label: sw.sale.payPart },
            ]}
          />
          {v.pay === "part" && (
            <div className="grid gap-x-4 sm:grid-cols-2">
              <Field label={sw.sale.paidCash}>
                {(id) => <MoneyInput id={id} value={v.paidCash} onChange={set("paidCash")} />}
              </Field>
              <Field label={sw.sale.paidMobile}>
                {(id) => <MoneyInput id={id} value={v.paidMobile} onChange={set("paidMobile")} />}
              </Field>
            </div>
          )}
        </div>
      )}

      {type === "expense" && (
        <div className="mt-4">
          <p className="mb-1 px-1 text-[13px] text-muted-foreground">{sw.expense.category}</p>
          <Segmented
            label={sw.expense.category}
            value={v.category}
            onChange={set("category")}
            options={[
              { value: "running", label: sw.expenseCategories.running },
              { value: "stock", label: sw.expenseCategories.stock },
            ]}
          />
        </div>
      )}

      {type === "withdrawal" && (
        <div className="mt-4">
          <p className="mb-1 px-1 text-[13px] text-muted-foreground">{sw.household.form}</p>
          <Segmented
            label={sw.household.form}
            value={v.form}
            onChange={set("form")}
            options={[
              { value: "money", label: sw.household.money },
              { value: "goods", label: sw.household.goods },
            ]}
          />
          {v.form === "goods" && (
            <p className="mt-2 px-1 text-sm text-muted-foreground">{sw.household.goodsHint}</p>
          )}
        </div>
      )}

      {type === "supplierPayment" && (
        <SupplierSelect
          suppliers={suppliers.data?.suppliers ?? []}
          value={v.supplierId}
          onChange={set("supplierId")}
          label={sw.suppliers.title}
        />
      )}

      {type === "expense" && v.category === "stock" && maySupplier && (
        <div className="grid gap-x-4 sm:grid-cols-2">
          <SupplierSelect
            suppliers={suppliers.data?.suppliers ?? []}
            value={v.supplierId}
            onChange={set("supplierId")}
            label={sw.suppliers.choose}
          />
          {v.supplierId && (
            <Field label={sw.suppliers.notPaidYet}>
              {(id) => (
                <MoneyInput id={id} value={v.owed} onChange={set("owed")} placeholder="30,000" />
              )}
            </Field>
          )}
        </div>
      )}

      {(type === "repayment" ||
        type === "supplierPayment" ||
        type === "expense" ||
        (type === "withdrawal" && v.form === "money")) && (
        <div className="mt-4">
          <p className="mb-1 px-1 text-[13px] text-muted-foreground">{sw.expense.paidWith}</p>
          <Segmented
            label={sw.expense.paidWith}
            value={v.method}
            onChange={set("method")}
            options={methodOptions}
          />
        </div>
      )}

      {type === "transfer" && (
        <div className="mt-4">
          <p className="mb-1 px-1 text-[13px] text-muted-foreground">{sw.transfer.direction}</p>
          <Segmented
            label={sw.transfer.direction}
            value={v.from}
            onChange={set("from")}
            options={[
              { value: "cash", label: sw.transfer.cashToMobile },
              { value: "mobile", label: sw.transfer.mobileToCash },
            ]}
          />
          <p className="mt-2 px-1 text-sm text-muted-foreground">{sw.transfer.hint}</p>
        </div>
      )}

      {type === "openingDebt" && (
        <p className="mt-3 px-1 text-sm text-muted-foreground">{sw.openingDebt.hint}</p>
      )}

      {(needsCustomer || type === "sale") && (
        <CustomerSelect
          shop={shop}
          customers={
            type === "repayment" ? list.filter((c) => c.balance > 0 || c.id === v.customerId) : list
          }
          value={v.customerId}
          onChange={set("customerId")}
          optional={!needsCustomer}
        />
      )}

      {correcting && (
        <Field label={sw.web.correctReason}>
          {(id) => (
            <TextInput
              id={id}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={sw.records.voidReasonPlaceholder}
            />
          )}
        </Field>
      )}

      <ErrorBox messages={errors} />
      <PrimaryButton type="submit" disabled={save.isPending} className="mt-6">
        {correcting ? sw.records.correct : sw.common.save}
      </PrimaryButton>
    </form>
  );
}

/** Choose a customer from the list, or add a new one by name. */
function CustomerSelect({
  shop,
  customers,
  value,
  onChange,
  optional,
}: {
  shop: WebShop;
  customers: ApiCustomer[];
  value: string;
  onChange: (id: string) => void;
  optional: boolean;
}) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const add = useMutation({
    mutationFn: () =>
      request<ApiCustomer>(`shops/${shop.id}/customers`, { body: { name: name.trim() } }),
    onSuccess: async (customer) => {
      await queryClient.invalidateQueries({ queryKey: ["web", shop.id, "customers"] });
      onChange(customer.id);
      setAdding(false);
      setName("");
      setErrors([]);
    },
    onError: (error) => setErrors(messagesOf(error)),
  });

  return (
    <Field label={optional ? `${sw.web.customer} (${sw.common.optional})` : sw.customers.choose}>
      {(id) => (
        <div>
          <div className="flex flex-wrap gap-2">
            <select
              id={id}
              className={`${selectClass} min-w-0 flex-1`}
              value={value}
              onChange={(e) => onChange(e.target.value)}
            >
              <option value="">{optional ? sw.web.noCustomer : sw.customers.choose}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.balance > 0 ? ` — ${sw.customers.owesAmount(c.balance)}` : ""}
                </option>
              ))}
            </select>
            <WebButton onClick={() => setAdding((a) => !a)}>+ {sw.customers.add}</WebButton>
          </div>
          {value && (
            <p className="mt-1.5 px-1 text-sm text-muted-foreground">
              {(() => {
                const balance = customers.find((c) => c.id === value)?.balance ?? 0;
                return balance > 0 ? sw.repayment.owes(balance) : sw.customers.clear;
              })()}
            </p>
          )}
          {adding && (
            <div className="mt-2 flex flex-wrap gap-2">
              <TextInput
                aria-label={sw.customers.name}
                className="h-11 min-w-0 flex-1"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={sw.customers.namePlaceholder}
              />
              <WebButton
                variant="primary"
                disabled={add.isPending || !name.trim()}
                onClick={() => add.mutate()}
              >
                {sw.common.save}
              </WebButton>
            </div>
          )}
          <ErrorBox messages={errors} />
        </div>
      )}
    </Field>
  );
}

/** Optional product for a sale or stock purchase, and how many. */
function ProductSelect({
  products,
  value,
  quantity,
  onPick,
  onQuantity,
}: {
  products: ApiProduct[];
  value: string;
  quantity: string;
  onPick: (product: ApiProduct | null) => void;
  onQuantity: (quantity: string) => void;
}) {
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  if (products.length === 0) return null;
  const sorted = [...products].sort((a, b) => a.name.localeCompare(b.name));

  /** A handheld scanner types the code and presses Enter (docs/13-barcodes.md). */
  function lookup() {
    const clean = cleanBarcode(code);
    if (!clean) {
      setProblem(code.trim() ? sw.barcode.badCode : null);
      return;
    }
    const found = findByBarcode(products, clean);
    if (found) {
      setProblem(null);
      setCode("");
      onPick(found);
    } else {
      setProblem(sw.barcode.notFound(clean));
    }
  }

  return (
    <div className="grid gap-x-4 sm:grid-cols-2">
      <Field label={sw.barcode.find} hint={problem ?? sw.barcode.findHint}>
        {(id) => (
          <TextInput
            id={id}
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                lookup();
              }
            }}
          />
        )}
      </Field>
      <Field label={sw.products.pick}>
        {(id) => (
          <select
            id={id}
            className={`${selectClass} w-full`}
            value={value}
            onChange={(e) => onPick(products.find((p) => p.id === e.target.value) ?? null)}
          >
            <option value="">—</option>
            {sorted.map((p) => (
              <option key={p.id} value={p.id}>
                {p.stock === undefined
                  ? p.name
                  : `${p.name} (${sw.products.stockLeft(p.stock, p.unit)})`}
              </option>
            ))}
          </select>
        )}
      </Field>
      {value && (
        <Field label={sw.products.quantity}>
          {(id) => (
            <TextInput
              id={id}
              inputMode="numeric"
              value={quantity}
              onChange={(e) => onQuantity(e.target.value.replace(/\D/g, "").slice(0, 7))}
            />
          )}
        </Field>
      )}
    </div>
  );
}

/** Choose one of the shop's suppliers, with what is owed to each. */
function SupplierSelect({
  suppliers,
  value,
  onChange,
  label,
}: {
  suppliers: ApiSupplier[];
  value: string;
  onChange: (supplierId: string) => void;
  label: string;
}) {
  const sorted = [...suppliers].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Field label={label}>
      {(id) => (
        <select
          id={id}
          className={`${selectClass} w-full`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">—</option>
          {sorted.map((s) => (
            <option key={s.id} value={s.id}>
              {s.owed > 0 ? `${s.name} (${sw.suppliers.owedAmount(s.owed)})` : s.name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
