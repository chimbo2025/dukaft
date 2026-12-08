import { closingDifference } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { unpaidAmount, type Customer, type LedgerRecord } from "@/domain/records";
import { formatDate, formatTime, recordLabel, sw } from "@/i18n/sw";

type Row = [label: string, value: string];

/** Every field of a record, as label/value rows. */
export function recordRows(r: LedgerRecord, customers: Map<string, Customer>): Row[] {
  const name = (id: string | undefined) => (id ? (customers.get(id)?.name ?? "?") : undefined);
  const rows: (Row | false)[] = [[sw.common.date, formatDate(r.businessDate)]];

  switch (r.type) {
    case "sale": {
      const unpaid = unpaidAmount(r);
      rows.push(
        [sw.sale.item, r.description],
        [sw.sale.total, formatTsh(r.total)],
        r.paidCash > 0 && [sw.sale.paidCash, formatTsh(r.paidCash)],
        r.paidMobile > 0 && [sw.sale.paidMobile, formatTsh(r.paidMobile)],
        unpaid > 0 && [sw.records.unpaid, formatTsh(unpaid)],
        r.customerId !== undefined && [sw.customers.name, name(r.customerId) ?? ""],
      );
      break;
    }
    case "openingDebt":
      rows.push(
        [sw.customers.name, name(r.customerId) ?? ""],
        [sw.common.amount, formatTsh(r.amount)],
      );
      break;
    case "repayment":
      rows.push(
        [sw.customers.name, name(r.customerId) ?? ""],
        [sw.common.amount, formatTsh(r.amount)],
        [sw.expense.paidWith, sw.methods[r.method]],
      );
      break;
    case "expense":
      rows.push(
        [sw.common.description, r.description],
        [sw.expense.category, sw.expenseCategories[r.category]],
        [sw.common.amount, formatTsh(r.amount)],
        [sw.expense.paidWith, sw.methods[r.method]],
      );
      break;
    case "withdrawal":
      rows.push(
        [sw.common.description, r.description],
        [sw.household.form, r.form === "goods" ? sw.household.goods : sw.household.money],
        [sw.common.amount, formatTsh(r.amount)],
        r.form === "money" && [sw.expense.paidWith, sw.methods[r.method]],
      );
      break;
    case "transfer":
      rows.push(
        [
          sw.transfer.direction,
          r.from === "cash" ? sw.transfer.cashToMobile : sw.transfer.mobileToCash,
        ],
        [sw.common.amount, formatTsh(r.amount)],
      );
      break;
    case "dayClosing": {
      const diff = closingDifference(r);
      rows.push(
        [sw.closing.expected, formatTsh(r.expectedCash)],
        [sw.closing.counted, formatTsh(r.countedCash)],
        [
          sw.closing.difference,
          diff === 0
            ? sw.closing.exact
            : diff > 0
              ? sw.closing.extra(diff)
              : sw.closing.short(-diff),
        ],
        r.note !== undefined && [sw.common.note, r.note],
      );
      break;
    }
  }

  rows.push([
    sw.records.createdAt,
    `${formatDate(r.createdAt.slice(0, 10))} ${formatTime(r.createdAt)}`,
  ]);
  return rows.filter((row): row is Row => row !== false);
}

export function RecordDetails({
  record,
  customers,
}: {
  record: LedgerRecord;
  customers: Map<string, Customer>;
}) {
  return (
    <div className="rounded-3xl bg-card p-5 shadow-sm">
      <p className="text-sm font-extrabold text-primary">{recordLabel(record)}</p>
      <dl className="mt-3 divide-y divide-border">
        {recordRows(record, customers).map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-sm font-bold text-muted-foreground">{label}</dt>
            <dd className="text-right text-base font-extrabold text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
