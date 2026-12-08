import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Pencil, Phone } from "lucide-react";
import {
  EmptyState,
  headerButtonClass,
  InfoStrip,
  Initials,
  Page,
  PageHeader,
  SectionTitle,
  Sheet,
} from "@/components/layout";
import { RecordCard } from "@/components/RecordCard";
import { customerBalance } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { isActive, unpaidAmount } from "@/domain/records";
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
  const totals = useMemo(() => {
    let credit = 0;
    let repaid = 0;
    for (const r of history) {
      if (!isActive(r)) continue;
      if (r.type === "sale") credit += unpaidAmount(r);
      if (r.type === "openingDebt") credit += r.amount;
      if (r.type === "repayment") repaid += r.amount;
    }
    return { credit, repaid };
  }, [history]);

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
            className={headerButtonClass}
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

      {/* Detail sheet with the avatar overlapping its top, as in the references. */}
      <section className="glass relative mt-14 rounded-[2rem] px-5 pb-5 pt-14 text-center">
        <Initials
          name={customer.name}
          className="brand absolute -top-11 left-1/2 h-[5.5rem] w-[5.5rem] -translate-x-1/2 text-2xl text-[color:var(--brand-foreground)] ring-[6px] ring-background"
        />
        <p className="text-sm text-muted-foreground">{sw.customers.balance}</p>
        <p
          className={`text-[2rem] font-extrabold leading-tight tabular-nums tracking-tight ${balance > 0 ? "text-deni" : "text-foreground"}`}
        >
          {formatTsh(Math.max(balance, 0))}
        </p>
        {balance < 0 && <p className="mt-1 text-sm font-bold">{sw.customers.credit(-balance)}</p>}

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <span
            className={`rounded-full px-3 py-1.5 text-sm font-bold ${balance > 0 ? "bg-deni-soft text-deni" : "bg-sale-soft text-sale"}`}
          >
            {balance > 0 ? sw.customers.owes : sw.customers.clear}
          </span>
          {customer.phone && (
            <a
              href={`tel:${customer.phone}`}
              className="flex min-h-9 items-center gap-1.5 rounded-full bg-secondary px-3 text-sm font-bold text-secondary-foreground"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden />
              {customer.phone}
            </a>
          )}
        </div>

        <div className="mt-4">
          <InfoStrip
            items={[
              { label: sw.customers.totalCredit, value: formatTsh(totals.credit) },
              { label: sw.customers.totalRepaid, value: formatTsh(totals.repaid) },
              { label: sw.customers.entries, value: history.length },
            ]}
          />
        </div>
      </section>

      {balance > 0 && (
        <Link
          to="/add"
          search={{ type: "repayment", customer: id }}
          className="mt-4 flex min-h-14 items-center justify-center rounded-full bg-gold text-base font-extrabold text-gold-foreground shadow-[var(--shadow-soft)] active:scale-[0.99]"
        >
          {sw.customers.recordRepayment}
        </Link>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link
          to="/add"
          search={{ type: "sale", customer: id, credit: true }}
          className="glass flex min-h-14 items-center justify-center rounded-full px-3 text-center text-sm font-extrabold text-foreground"
        >
          {sw.customers.creditSale}
        </Link>
        <Link
          to="/add"
          search={{ type: "openingDebt", customer: id }}
          className="glass flex min-h-14 items-center justify-center rounded-full px-3 text-center text-sm font-extrabold text-foreground"
        >
          {sw.customers.addOpeningDebt}
        </Link>
      </div>

      <SectionTitle>{sw.customers.history}</SectionTitle>
      {history.length === 0 ? (
        <EmptyState>{sw.common.nothingFound}</EmptyState>
      ) : (
        <Sheet>
          {history.map((r) => (
            <RecordCard key={r.id} record={r} variant="row" />
          ))}
        </Sheet>
      )}
    </Page>
  );
}
