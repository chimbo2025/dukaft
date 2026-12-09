import { sw } from "@/i18n/sw";
import { unpaidAmount, type LedgerRecord } from "@/domain/records";

export const recordFilters = ["all", "sale", "debt", "expense", "household", "other"] as const;
export type RecordFilter = (typeof recordFilters)[number];

export const recordFilterLabels: Record<RecordFilter, string> = sw.records.filters;

export function parseRecordFilter(value: unknown): RecordFilter {
  return recordFilters.includes(value as RecordFilter) ? (value as RecordFilter) : "all";
}

export function matchesFilter(r: LedgerRecord, filter: RecordFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "sale":
      return r.type === "sale";
    case "debt":
      return (
        r.type === "openingDebt" ||
        r.type === "repayment" ||
        (r.type === "sale" && unpaidAmount(r) > 0)
      );
    case "expense":
      return r.type === "expense" || r.type === "supplierPayment";
    case "household":
      return r.type === "withdrawal";
    case "other":
      return r.type === "transfer" || r.type === "dayClosing" || r.type === "stockCount";
  }
}

/** Newest business date first; within a day, newest entry first. */
export function byNewest(a: LedgerRecord, b: LedgerRecord): number {
  return b.businessDate.localeCompare(a.businessDate) || b.createdAt.localeCompare(a.createdAt);
}
