import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Phone, Receipt } from "lucide-react";
import {
  BoxPair,
  boxClass,
  DetailHeader,
  DetailSheet,
  EmptyState,
  headerButtonClass,
  InfoStrip,
  Initials,
  Page,
  PageHeader,
  Pill,
  SectionTitle,
  Sheet,
  slideBarClass,
  slidePillClass,
} from "@/components/layout";
import { RecordCard } from "@/components/RecordCard";
import { supplierBalance } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { isActive } from "@/domain/records";
import { byNewest } from "@/features/records/filters";
import { SupplierForm } from "@/features/suppliers/SupplierForm";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";
import { useSyncRole } from "@/sync/provider";

export const Route = createFileRoute("/suppliers/$id")({
  head: () => ({ meta: [{ title: `${sw.suppliers.title} — dukaLedger` }] }),
  component: SupplierScreen,
});

/** One supplier: what is owed, the statement of purchases and payments, and paying. */
function SupplierScreen() {
  const { id } = Route.useParams();
  const { suppliers, records } = useLedger();
  const [editing, setEditing] = useState(false);
  const allowed = useSyncRole() !== "employee";
  const supplier = suppliers.find((s) => s.id === id);

  const history = useMemo(
    () => records.filter((r) => "supplierId" in r && r.supplierId === id).sort(byNewest),
    [records, id],
  );
  const balance = useMemo(() => supplierBalance(records, id), [records, id]);
  const totals = useMemo(() => {
    let bought = 0;
    let paid = 0;
    for (const r of history) {
      if (!isActive(r)) continue;
      if (r.type === "expense") bought += r.amount;
      if (r.type === "supplierPayment") paid += r.amount;
    }
    return { bought, paid };
  }, [history]);

  if (!supplier || !allowed) {
    return (
      <Page>
        <PageHeader title={sw.suppliers.title} back />
        <div className="mt-5">
          <EmptyState>{sw.suppliers.notFound}</EmptyState>
        </div>
      </Page>
    );
  }

  return (
    <div className="pb-2">
      <DetailHeader
        title={sw.suppliers.title}
        action={
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
            aria-label={sw.suppliers.edit}
            className={headerButtonClass}
          >
            <Pencil className="h-[18px] w-[18px]" aria-hidden />
          </button>
        }
      />

      <DetailSheet badge={<Initials name={supplier.name} className="h-full w-full text-2xl" />}>
        <h2 className="text-center text-xl font-bold">{supplier.name}</h2>
        <p className="mb-3 mt-0.5 text-center text-sm text-muted-foreground">
          {sw.suppliers.balance}:{" "}
          <b className={balance > 0 ? "text-deni" : "text-foreground"}>
            {formatTsh(Math.max(balance, 0))}
          </b>
          {balance < 0 && <> · {sw.suppliers.extra(-balance)}</>}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Pill className={balance > 0 ? "bg-deni-soft text-deni" : "bg-sale-soft text-sale"}>
            {balance > 0 ? sw.suppliers.owed : sw.suppliers.clear}
          </Pill>
          {supplier.phone && (
            <a
              href={`tel:${supplier.phone}`}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground"
            >
              <Phone className="h-3 w-3" aria-hidden />
              {supplier.phone}
            </a>
          )}
        </div>

        <div className="mt-4">
          <InfoStrip
            items={[
              { label: sw.suppliers.totalBought, value: formatTsh(totals.bought) },
              { label: sw.suppliers.totalPaid, value: formatTsh(totals.paid) },
              { label: sw.customers.entries, value: history.length },
            ]}
          />
        </div>

        <BoxPair>
          <Link to="/add" search={{ type: "expense" }} className={boxClass}>
            <Receipt className="mb-1.5 h-[18px] w-[18px]" aria-hidden />
            {sw.expense.title}
            <b>{sw.expenseCategories.stock}</b>
          </Link>
        </BoxPair>

        {editing && (
          <>
            <SectionTitle>{sw.suppliers.edit}</SectionTitle>
            <SupplierForm supplier={supplier} onSaved={() => setEditing(false)} />
          </>
        )}

        <SectionTitle>{sw.suppliers.history}</SectionTitle>
        {history.length === 0 ? (
          <EmptyState>{sw.common.nothingFound}</EmptyState>
        ) : (
          <Sheet>
            {history.map((r) => (
              <RecordCard key={r.id} record={r} variant="row" />
            ))}
          </Sheet>
        )}

        {balance > 0 && (
          <div className={slideBarClass}>
            <Link
              to="/add"
              search={{ type: "supplierPayment", supplier: id }}
              className={slidePillClass}
            >
              {sw.suppliers.recordPayment}
            </Link>
            <span aria-hidden className="ml-auto font-bold tracking-[2px] text-white/75">
              ›››››
            </span>
          </div>
        )}
      </DetailSheet>
    </div>
  );
}
