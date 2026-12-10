import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SecondaryButton } from "@/components/form";
import { Card, EmptyState, Page, PageHeader, SectionTitle, Sheet } from "@/components/layout";
import { formatTsh } from "@/domain/money";
import type { Product } from "@/domain/records";
import { isLowStock, stockLevels } from "@/domain/stock";
import { ProductForm } from "@/features/products/ProductForm";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";
import { useSyncRole } from "@/sync/provider";

export const Route = createFileRoute("/products")({
  head: () => ({ meta: [{ title: `${sw.products.title} — dukaLedger` }] }),
  validateSearch: (search: Record<string, unknown>): { barcode?: string } =>
    typeof search["barcode"] === "string" ? { barcode: search["barcode"] } : {},
  component: Products,
});

/** The shop's products: add, change, hide. Employees on a linked phone only look. */
function Products() {
  const { products, records, ledger } = useLedger();
  const stock = useMemo(() => stockLevels(products, records), [products, records]);
  const role = useSyncRole();
  const mayEdit = role !== "employee";
  const { barcode: startBarcode } = Route.useSearch();
  const [adding, setAdding] = useState(startBarcode !== undefined);
  const [editing, setEditing] = useState<string | null>(null);

  const { active, hidden } = useMemo(() => {
    const byName = (a: Product, b: Product) => a.name.localeCompare(b.name);
    return {
      active: products.filter((p) => !p.archivedAt).sort(byName),
      hidden: products.filter((p) => p.archivedAt).sort(byName),
    };
  }, [products]);

  const lowCount = active.filter((p) => isLowStock(p, stock)).length;

  async function archive(product: Product, archived: boolean) {
    await ledger.setProductArchived(product.id, archived);
    setEditing(null);
    toast.success(sw.common.saved);
  }

  const row = (p: Product) => (
    <div key={p.id} className="border-b border-border py-3 last:border-0">
      {editing === p.id ? (
        <>
          <ProductForm
            product={p}
            onSaved={() => {
              setEditing(null);
              toast.success(sw.common.saved);
            }}
            onCancel={() => setEditing(null)}
          />
          <SecondaryButton
            type="button"
            className="mt-2.5"
            onClick={() => void archive(p, !p.archivedAt)}
          >
            {p.archivedAt ? sw.products.unarchive : sw.products.archive}
          </SecondaryButton>
        </>
      ) : (
        <button
          type="button"
          disabled={!mayEdit}
          onClick={() => setEditing(p.id)}
          aria-label={mayEdit ? `${sw.products.edit}: ${p.name}` : p.name}
          className="flex min-h-12 w-full items-center gap-3 text-left disabled:cursor-default"
        >
          <span className="min-w-0 flex-1">
            <b className="block truncate text-[14.5px] font-bold text-foreground">{p.name}</b>
            <small className="block truncate text-[12.5px] text-muted-foreground">
              {p.price !== undefined ? formatTsh(p.price) : sw.products.noPrice}
              {stock.has(p.id) && ` · ${sw.products.stockLeft(stock.get(p.id)!, p.unit)}`}
              {isLowStock(p, stock) && (
                <b className="ml-1.5 rounded-full bg-deni-soft px-2 py-0.5 text-[11px] text-deni">
                  {sw.products.low}
                </b>
              )}
            </small>
          </span>
        </button>
      )}
    </div>
  );

  return (
    <Page>
      <PageHeader title={sw.products.title} subtitle={sw.products.subtitle} back />

      {mayEdit ? (
        adding ? (
          <div className="mb-4">
            <ProductForm
              {...(startBarcode ? { barcode: startBarcode } : {})}
              onSaved={() => {
                setAdding(false);
                toast.success(sw.common.saved);
              }}
              onCancel={() => setAdding(false)}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="glass mb-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-[1.25rem] text-[15px] font-bold text-primary"
          >
            <Plus className="h-5 w-5" aria-hidden />
            {sw.products.add}
          </button>
        )
      ) : (
        <p className="mb-3 text-[13px] text-muted-foreground">{sw.products.readOnly}</p>
      )}

      {mayEdit && products.some((p) => p.trackStock && !p.archivedAt) && (
        <Link
          to="/add"
          search={{ type: "count" }}
          className="glass mb-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-[1.25rem] text-[15px] font-bold text-primary"
        >
          <ClipboardList className="h-5 w-5" aria-hidden />
          {sw.stockCount.open}
        </Link>
      )}
      {lowCount > 0 && (
        <p className="mb-3 rounded-3xl bg-deni-soft p-3 text-sm font-bold text-deni">
          {sw.products.lowCount(lowCount)}
        </p>
      )}
      {active.length === 0 ? (
        <EmptyState>{sw.products.none}</EmptyState>
      ) : (
        <Sheet>{active.map(row)}</Sheet>
      )}

      {hidden.length > 0 && (
        <>
          <SectionTitle>{sw.products.archivedTitle}</SectionTitle>
          <Card>
            <p className="mb-1 text-[13px] text-muted-foreground">{sw.products.archivedHint}</p>
            {hidden.map(row)}
          </Card>
        </>
      )}
    </Page>
  );
}
