import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { BookOpen, Pencil, Phone, ShoppingBag } from "lucide-react";
import { Segmented } from "@/components/form";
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
  const [tab, setTab] = useState<"history" | "more">("history");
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
    <div className="pb-2">
      <DetailHeader
        title={sw.customers.title}
        action={
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setTab("more");
            }}
            aria-expanded={editing}
            aria-label={sw.customers.edit}
            className={headerButtonClass}
          >
            <Pencil className="h-[18px] w-[18px]" aria-hidden />
          </button>
        }
      />

      <DetailSheet badge={<Initials name={customer.name} className="h-full w-full text-2xl" />}>
        <h2 className="text-center text-xl font-bold">{customer.name}</h2>
        <p className="mb-3 mt-0.5 text-center text-sm text-muted-foreground">
          {sw.customers.balance}:{" "}
          <b className={balance > 0 ? "text-deni" : "text-foreground"}>
            {formatTsh(Math.max(balance, 0))}
          </b>
          {balance < 0 && <> · {sw.customers.credit(-balance)}</>}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Pill className={balance > 0 ? "bg-deni-soft text-deni" : "bg-sale-soft text-sale"}>
            {balance > 0 ? sw.customers.owes : sw.customers.clear}
          </Pill>
          {customer.phone && (
            <a
              href={`tel:${customer.phone}`}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground"
            >
              <Phone className="h-3 w-3" aria-hidden />
              {customer.phone}
            </a>
          )}
          <Pill>
            {sw.customers.entries} {history.length}
          </Pill>
        </div>

        <div className="my-4">
          <Segmented<"history" | "more">
            label={customer.name}
            value={tab}
            onChange={setTab}
            options={[
              { value: "history", label: sw.customers.history },
              { value: "more", label: sw.customers.actions },
            ]}
          />
        </div>

        <InfoStrip
          items={[
            { label: sw.customers.totalCredit, value: formatTsh(totals.credit) },
            { label: sw.customers.totalRepaid, value: formatTsh(totals.repaid) },
            { label: sw.customers.entries, value: history.length },
          ]}
        />

        {tab === "history" ? (
          <>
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
          </>
        ) : (
          <>
            <SectionTitle>{sw.customers.actions}</SectionTitle>
            <BoxPair>
              <Link
                to="/add"
                search={{ type: "sale", customer: id, credit: true }}
                className={boxClass}
              >
                <ShoppingBag className="mb-1.5 h-[18px] w-[18px]" aria-hidden />
                {sw.add.sale}
                <b>{sw.customers.creditSale}</b>
              </Link>
              <Link to="/add" search={{ type: "openingDebt", customer: id }} className={boxClass}>
                <BookOpen className="mb-1.5 h-[18px] w-[18px]" aria-hidden />
                {sw.customers.amountHeading}
                <b>{sw.customers.addOpeningDebt}</b>
              </Link>
            </BoxPair>
            {editing && (
              <>
                <SectionTitle>{sw.customers.edit}</SectionTitle>
                <CustomerForm customer={customer} onSaved={() => setEditing(false)} />
              </>
            )}
          </>
        )}

        {balance > 0 && (
          <div className={slideBarClass}>
            <Link to="/add" search={{ type: "repayment", customer: id }} className={slidePillClass}>
              {sw.customers.recordRepayment}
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
