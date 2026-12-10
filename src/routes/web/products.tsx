import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, MoneyInput, PrimaryButton, Segmented, TextInput } from "@/components/form";
import { COMMON_UNITS, checkProduct } from "@/domain/products";
import { formatTsh } from "@/domain/money";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { can, has, messagesOf, request, type ApiProduct } from "@/web/api";
import { useShop } from "@/web/session";
import {
  ErrorBox,
  Loading,
  WebButton,
  WebDialog,
  WebHeader,
  tableClass,
  tdClass,
  thClass,
  useProducts,
} from "@/web/ui";

export const Route = createFileRoute("/web/products")({
  head: () => ({ meta: [{ title: `${sw.web.menu.products} — ${sw.web.title}` }] }),
  component: ProductsPage,
});

/** At or below the warning level; the server works out `stock`. */
const isLow = (p: ApiProduct) =>
  p.lowStockAt !== undefined && p.stock !== undefined && p.stock <= p.lowStockAt;

function ProductsPage() {
  const shop = useShop();
  const products = useProducts(shop);
  const [editing, setEditing] = useState<ApiProduct | "new" | null>(null);
  const mayEdit = can.correct(shop.role) && shop.isActive && has(shop, "web_records");

  const all = products.data?.products ?? [];
  const byName = (a: ApiProduct, b: ApiProduct) => a.name.localeCompare(b.name);
  const active = all.filter((p) => !p.archivedAt).sort(byName);
  const hidden = all.filter((p) => p.archivedAt).sort(byName);

  const table = (list: ApiProduct[]) => (
    <div className="sheet overflow-x-auto rounded-[22px]">
      <table className={tableClass}>
        <thead>
          <tr>
            <th className={thClass}>{sw.products.name}</th>
            <th className={cn(thClass, "text-right")}>{sw.products.priceHeading}</th>
            <th className={cn(thClass, "hidden text-right sm:table-cell")}>
              {sw.products.costHeading}
            </th>
            <th className={cn(thClass, "hidden text-right sm:table-cell")}>
              {sw.products.openingHeading}
            </th>
            <th className={cn(thClass, "text-right")}>{sw.products.stockHeading}</th>
          </tr>
        </thead>
        <tbody>
          {list.map((p) => (
            <tr key={p.id} className="hover:bg-muted/60">
              <td className={tdClass}>
                {mayEdit ? (
                  <button
                    type="button"
                    onClick={() => setEditing(p)}
                    className="font-semibold text-foreground hover:text-primary"
                  >
                    {p.name}
                  </button>
                ) : (
                  <span className="font-semibold">{p.name}</span>
                )}
                {p.barcode && (
                  <span className="block text-xs font-normal text-muted-foreground">
                    {p.barcode}
                  </span>
                )}
              </td>
              <td className={cn(tdClass, "text-right tabular-nums")}>
                {p.price !== undefined ? formatTsh(p.price) : "—"}
              </td>
              <td className={cn(tdClass, "hidden text-right tabular-nums sm:table-cell")}>
                {p.cost !== undefined ? formatTsh(p.cost) : "—"}
              </td>
              <td className={cn(tdClass, "hidden text-right tabular-nums sm:table-cell")}>
                {p.trackStock ? p.openingStock : "—"}
              </td>
              <td className={cn(tdClass, "text-right font-bold tabular-nums")}>
                {p.stock ?? "—"}
                {p.stock !== undefined && p.unit && (
                  <span className="ml-1 font-normal text-muted-foreground">{p.unit}</span>
                )}
                {isLow(p) && (
                  <span className="ml-2 rounded-full bg-deni-soft px-2 py-0.5 text-[11px] text-deni">
                    {sw.products.low}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <WebHeader
        title={sw.web.menu.products}
        subtitle={sw.products.subtitle}
        actions={
          mayEdit && (
            <WebButton variant="primary" onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" aria-hidden />
              {sw.products.add}
            </WebButton>
          )
        }
      />
      {!can.correct(shop.role) && (
        <p className="mb-3 text-sm text-muted-foreground">{sw.products.readOnly}</p>
      )}
      {active.some(isLow) && (
        <p className="mb-3 rounded-[18px] bg-deni-soft p-3 text-sm font-bold text-deni">
          {sw.products.lowCount(active.filter(isLow).length)}
        </p>
      )}
      {products.isPending ? (
        <Loading />
      ) : products.isError ? (
        <ErrorBox messages={messagesOf(products.error)} />
      ) : active.length === 0 ? (
        <p className="sheet rounded-[22px] px-4 py-10 text-center text-sm text-muted-foreground">
          {sw.products.none}
        </p>
      ) : (
        table(active)
      )}
      {hidden.length > 0 && (
        <>
          <h2 className="mb-1 mt-6 text-base font-bold text-foreground">
            {sw.products.archivedTitle}
          </h2>
          <p className="mb-2 text-sm text-muted-foreground">{sw.products.archivedHint}</p>
          {table(hidden)}
        </>
      )}

      <WebDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === "new" ? sw.products.add : sw.products.edit}
      >
        {editing !== null && (
          <ProductForm
            key={editing === "new" ? "new" : editing.id}
            shopId={shop.id}
            product={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </WebDialog>
    </>
  );
}

function ProductForm({
  shopId,
  product,
  onDone,
}: {
  shopId: string;
  product?: ApiProduct | undefined;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product?.price?.toString() ?? "");
  const [cost, setCost] = useState(product?.cost?.toString() ?? "");
  const [trackStock, setTrackStock] = useState(product?.trackStock ?? false);
  const [openingStock, setOpeningStock] = useState(product?.openingStock?.toString() ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "");
  const [barcode, setBarcode] = useState(product?.barcode ?? "");
  const [lowStockAt, setLowStockAt] = useState(product?.lowStockAt?.toString() ?? "");
  const [errors, setErrors] = useState<string[]>([]);

  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: ["web", shopId, "products"] });
    toast.success(sw.common.saved);
    onDone();
  };
  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      product
        ? request(`shops/${shopId}/products/${product.id}`, { method: "PATCH", body })
        : request(`shops/${shopId}/products`, { body }),
    onSuccess: done,
    onError: (error) => setErrors(messagesOf(error)),
  });
  const archive = useMutation({
    mutationFn: (archived: boolean) =>
      request(`shops/${shopId}/products/${product!.id}`, { method: "PATCH", body: { archived } }),
    onSuccess: done,
    onError: (error) => setErrors(messagesOf(error)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const checked = checkProduct({
      name,
      price,
      cost,
      trackStock,
      openingStock,
      lowStockAt,
      unit,
      barcode,
    });
    if (!checked.ok) {
      setErrors(checked.error.map((code) => sw.products.errors[code]));
      return;
    }
    const v = checked.value;
    save.mutate({
      name: v.name,
      price: v.price ?? null,
      cost: v.cost ?? null,
      trackStock: v.trackStock,
      openingStock: v.openingStock,
      lowStockAt: v.lowStockAt ?? null,
      unit: v.unit ?? null,
      barcode: v.barcode ?? null,
    });
  }

  return (
    <form noValidate onSubmit={submit}>
      <Field label={sw.products.name} className="mt-0">
        {(id) => (
          <TextInput
            id={id}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={sw.products.namePlaceholder}
          />
        )}
      </Field>
      <Field label={sw.products.unit} hint={sw.products.unitHint}>
        {(id) => (
          <>
            <TextInput id={id} value={unit} onChange={(e) => setUnit(e.target.value)} />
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
      <Field label={sw.barcode.label} hint={sw.barcode.hint}>
        {(id) => (
          <TextInput
            id={id}
            autoComplete="off"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            onKeyDown={(e) => {
              // a handheld scanner ends with Enter: do not submit the form half filled
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        )}
      </Field>
      <Field label={sw.products.price}>
        {(id) => <MoneyInput id={id} value={price} onChange={setPrice} />}
      </Field>
      <Field label={sw.products.cost}>
        {(id) => <MoneyInput id={id} value={cost} onChange={setCost} />}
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
        <Field label={sw.products.openingStock} hint={sw.products.openingStockHint}>
          {(id) => (
            <TextInput
              id={id}
              inputMode="numeric"
              value={openingStock}
              onChange={(e) => setOpeningStock(e.target.value.replace(/\D/g, "").slice(0, 7))}
            />
          )}
        </Field>
      )}
      {trackStock && (
        <Field label={sw.products.lowStockAt} hint={sw.products.lowStockAtHint}>
          {(id) => (
            <TextInput
              id={id}
              inputMode="numeric"
              value={lowStockAt}
              onChange={(e) => setLowStockAt(e.target.value.replace(/\D/g, "").slice(0, 7))}
            />
          )}
        </Field>
      )}
      <ErrorBox messages={errors} />
      <PrimaryButton type="submit" disabled={save.isPending} className="mt-6">
        {sw.common.save}
      </PrimaryButton>
      {product && (
        <WebButton
          type="button"
          className="mt-3 w-full"
          disabled={archive.isPending}
          onClick={() => archive.mutate(!product.archivedAt)}
        >
          {product.archivedAt ? sw.products.unarchive : sw.products.archive}
        </WebButton>
      )}
    </form>
  );
}
