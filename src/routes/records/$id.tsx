import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, Page, PageHeader } from "@/components/layout";
import { RecordActions } from "@/features/records/RecordActions";
import { RecordDetails } from "@/features/records/RecordDetails";
import { sw } from "@/i18n/sw";
import { useCustomerMap, useLedger } from "@/store/ledger";

export const Route = createFileRoute("/records/$id")({
  head: () => ({ meta: [{ title: `${sw.records.detail} — dukaLedger` }] }),
  component: RecordScreen,
});

function RecordScreen() {
  const { id } = Route.useParams();
  const { records } = useLedger();
  const customers = useCustomerMap();
  const record = records.find((r) => r.id === id);

  return (
    <Page>
      <PageHeader title={sw.records.detail} back />
      <div className="mt-5">
        {record ? (
          <>
            <RecordDetails record={record} customers={customers} />
            <RecordActions record={record} />
          </>
        ) : (
          <EmptyState>{sw.records.notFound}</EmptyState>
        )}
      </div>
    </Page>
  );
}
