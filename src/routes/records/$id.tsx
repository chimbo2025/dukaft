import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { DetailHeader, DetailSheet, EmptyState, Page, PageHeader } from "@/components/layout";
import { describeRecord } from "@/features/records/describe";
import { RecordActions } from "@/features/records/RecordActions";
import { RecordBadge, RecordDetails } from "@/features/records/RecordDetails";
import { sw } from "@/i18n/sw";
import { useCustomerMap, useLedger, useSupplierMap } from "@/store/ledger";

export const Route = createFileRoute("/records/$id")({
  head: () => ({ meta: [{ title: `${sw.records.detail} — dukaLedger` }] }),
  component: RecordScreen,
});

function RecordScreen() {
  const { id } = Route.useParams();
  const { records, products } = useLedger();
  const customers = useCustomerMap();
  const suppliers = useSupplierMap();
  const productNames = useMemo(
    () => new Map(products.map((p) => [p.id, { name: p.name, unit: p.unit }])),
    [products],
  );
  const record = records.find((r) => r.id === id);

  if (!record) {
    return (
      <Page>
        <PageHeader title={sw.records.detail} back />
        <div className="mt-5">
          <EmptyState>{sw.records.notFound}</EmptyState>
        </div>
      </Page>
    );
  }
  const tone = describeRecord(record, customers, suppliers).tone;
  return (
    <div className="pb-2">
      <DetailHeader title={sw.records.detail} />
      <DetailSheet badge={<RecordBadge record={record} tone={tone} />}>
        <RecordDetails
          record={record}
          customers={customers}
          products={productNames}
          suppliers={suppliers}
        />
        <RecordActions record={record} />
      </DetailSheet>
    </div>
  );
}
