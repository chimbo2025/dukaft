import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Phone } from "lucide-react";
import { EmptyState, Initials, Page, PageHeader, SectionTitle } from "@/components/layout";
import { RecordCard } from "@/components/RecordCard";
import { customerBalance } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { CustomerForm } from "@/features/customers/CustomerForm";
import { byNewest } from "@/features/records/filters";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";

export const Route = createFileRoute("/customers/$id")({
  head: () => ({ meta: [{ title: `${sw.customers.title} — dukaLedger` }] }),
  component: CustomerScreen,
});

function CustomerScreen() {
  const { id } = Route.useParams();
  const { customers, records } = useLedger();
  const [editing, setEditing] = useState(false);
  const customer = customers.find((c) => c.id === id);

  const history = useMemo(
    () => records.filter((r) => "customerId" in r && r.customerId === id).sort(byNewest),
    [records, id],
  );
  const balance = useMemo(() => customerBalance(records, id), [records, id]);

  if (!customer) {
    return (
      <Page>
        <PageHeader title={sw.customers.title} back />
        <div className="mt-5">
          <EmptyState>{sw.customers.notFound}</EmptyState>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        title={customer.name}
        back
        action={
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-expanded={editing}
            aria-label={sw.customers.edit}
            className="grid h-12 w-12 place-items-center rounded-full bg-card text-foreground shadow-sm"
          >
            <Pencil className="h-5 w-5" aria-hidden />
          </button>
        }
      />

      {editing && (
        <div className="mt-4">
          <CustomerForm customer={customer} onSaved={() => setEditing(false)} />
        </div>
      )}

      <section className="mt-5 rounded-[2rem] bg-primary p-5 text-primary-foreground shadow-sm">
        <div className="flex items-center gap-3">
          <Initials
            name={customer.name}
            className="bg-primary-foreground/20 text-primary-foreground"
          />
          {customer.phone && (
            <a
              href={`tel:${customer.phone}`}
              className="flex min-h-12 items-center gap-2 rounded-full bg-primary-foreground/15 px-4 text-sm font-extrabold"
            >
              <Phone className="h-4 w-4" aria-hidden />
              {customer.phone}
            </a>
          )}
        </div>
        <p className="mt-4 text-sm font-bold opacity-95">{sw.customers.balance}</p>
        <p className="text-4xl font-extrabold tabular-nums">{formatTsh(Math.max(balance, 0))}</p>
        {balance < 0 && <p className="mt-1 text-sm font-bold">{sw.customers.credit(-balance)}</p>}
      </section>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {balance > 0 && (
          <Link
            to="/add"
            search={{ type: "repayment", customer: id }}
            className="col-span-2 flex min-h-14 items-center justify-center rounded-2xl bg-gold text-lg font-extrabold text-gold-foreground shadow-sm"
          >
            {sw.customers.recordRepayment}
          </Link>
        )}
        <Link
          to="/add"
          search={{ type: "sale", customer: id, credit: true }}
          className="flex min-h-14 items-center justify-center rounded-2xl bg-card px-2 text-center text-base font-extrabold text-foreground shadow-sm"
        >
          {sw.customers.creditSale}
        </Link>
        <Link
          to="/add"
          search={{ type: "openingDebt", customer: id }}
          className="flex min-h-14 items-center justify-center rounded-2xl bg-card px-2 text-center text-base font-extrabold text-foreground shadow-sm"
        >
          {sw.customers.addOpeningDebt}
        </Link>
      </div>

      <SectionTitle>{sw.customers.history}</SectionTitle>
      <div className="space-y-3">
        {history.length === 0 ? (
          <EmptyState>{sw.common.nothingFound}</EmptyState>
        ) : (
          history.map((r) => <RecordCard key={r.id} record={r} />)
        )}
      </div>
    </Page>
  );
}
