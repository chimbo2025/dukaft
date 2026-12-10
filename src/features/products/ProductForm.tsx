import { useState, type FormEvent } from "react";
import {
  ErrorList,
  Field,
  MoneyInput,
  PrimaryButton,
  SecondaryButton,
  Segmented,
  TextInput,
} from "@/components/form";
import { ScanButton } from "@/features/add/BarcodeScanner";
import { COMMON_UNITS, type ProductError } from "@/domain/products";
import type { Product } from "@/domain/records";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";

/** Add a product, or change one when `product` is given. */
export function ProductForm({
  product,
  barcode: startBarcode,
  onSaved,
  onCancel,
}: {
  product?: Product;
  /** A code to start with, for a new product (docs/13-barcodes.md). */
  barcode?: string;
  onSaved: (product: Product) => void;
  onCancel?: () => void;
}) {
  const { ledger } = useLedger();
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price?.toString() ?? "");
  const [cost, setCost] = useState(product?.cost?.toString() ?? "");
  const [trackStock, setTrackStock] = useState(product?.trackStock ?? false);
  const [openingStock, setOpeningStock] = useState(product?.openingStock?.toString() ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "");
  const [barcode, setBarcode] = useState(product?.barcode ?? startBarcode ?? "");
  const [lowStockAt, setLowStockAt] = useState(product?.lowStockAt?.toString() ?? "");
  const [errors, setErrors] = useState<ProductError[]>([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      const input = { name, price, cost, trackStock, openingStock, lowStockAt, unit, barcode };
      const result = product
        ? await ledger.updateProduct(product.id, input)
        : await ledger.addProduct(input);
      if (result.ok) {
        setErrors([]);
        onSaved(result.value);
      } else {
        setErrors(result.error);
      }
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const problem = (code: ProductError) =>
    errors.includes(code) ? sw.products.errors[code] : undefined;

  return (
    <form onSubmit={submit} noValidate className="glass rounded-[1.75rem] p-5">
      <Field label={sw.products.name} error={problem("name_required")} className="mt-0">
        {(id, describedBy) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={sw.products.namePlaceholder}
            autoComplete="off"
          />
        )}
      </Field>
      <Field label={sw.products.unit} hint={sw.products.unitHint} error={problem("unit_invalid")}>
        {(id, describedBy) => (
          <>
            <TextInput
              id={id}
              aria-describedby={describedBy}
              autoComplete="off"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {COMMON_UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className="min-h-9 rounded-full bg-muted px-3 text-[13px] font-medium text-foreground"
                >
                  {u}
                </button>
              ))}
            </div>
          </>
        )}
      </Field>
      <Field
        label={sw.barcode.label}
        hint={sw.barcode.hint}
        error={problem("barcode_invalid") ?? problem("barcode_taken")}
      >
        {(id, describedBy) => (
          <div className="flex gap-2">
            <TextInput
              id={id}
              aria-describedby={describedBy}
              autoComplete="off"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              onKeyDown={(e) => {
                // a handheld scanner ends with Enter: do not submit the form half filled
                if (e.key === "Enter") e.preventDefault();
              }}
            />
            <ScanButton onCode={setBarcode} />
          </div>
        )}
      </Field>
      <Field label={sw.products.price} error={problem("price_invalid")}>
        {(id, describedBy) => (
          <MoneyInput id={id} aria-describedby={describedBy} value={price} onChange={setPrice} />
        )}
      </Field>
      <Field label={sw.products.cost} error={problem("cost_invalid")}>
        {(id, describedBy) => (
          <MoneyInput id={id} aria-describedby={describedBy} value={cost} onChange={setCost} />
        )}
      </Field>
      <div className="mt-4">
        <span className="block px-1 pb-1 text-[13px] text-muted-foreground">
          {sw.products.trackStock}
        </span>
        <Segmented<"yes" | "no">
          label={sw.products.trackStock}
          value={trackStock ? "yes" : "no"}
          onChange={(v) => setTrackStock(v === "yes")}
          options={[
            { value: "yes", label: sw.products.yes },
            { value: "no", label: sw.products.no },
          ]}
        />
      </div>
      {trackStock && (
        <Field
          label={sw.products.openingStock}
          hint={sw.products.openingStockHint}
          error={problem("opening_stock_invalid")}
        >
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              inputMode="numeric"
              autoComplete="off"
              value={openingStock}
              onChange={(e) => setOpeningStock(e.target.value.replace(/\D/g, "").slice(0, 7))}
            />
          )}
        </Field>
      )}
      {trackStock && (
        <Field
          label={sw.products.lowStockAt}
          hint={sw.products.lowStockAtHint}
          error={problem("low_stock_invalid")}
        >
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              inputMode="numeric"
              autoComplete="off"
              value={lowStockAt}
              onChange={(e) => setLowStockAt(e.target.value.replace(/\D/g, "").slice(0, 7))}
            />
          )}
        </Field>
      )}
      <ErrorList errors={failed ? [sw.errors.saveFailed] : []} />
      <PrimaryButton type="submit" disabled={busy} className="mt-4">
        {sw.common.save}
      </PrimaryButton>
      {onCancel && (
        <SecondaryButton type="button" className="mt-2.5" onClick={onCancel}>
          {sw.common.cancel}
        </SecondaryButton>
      )}
    </form>
  );
}
