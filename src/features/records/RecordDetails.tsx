import { closingDifference } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { unpaidAmount, type Customer, type LedgerRecord } from "@/domain/records";
import { formatDate, formatTime, recordLabel, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { InfoStrip, Pill, SectionTitle, Sheet } from "@/components/layout";
import { describeRecord, type Tone } from "./describe";
import { recordIcon, toneLook } from "./look";

type Row = [label: string, value: string];

/** Every field of a record, as label/value rows. */
export function recordRows(
  r: LedgerRecord,
  customers: Map<string, Customer>,
  products?: Map<string, { name: string; unit?: string | undefined }>,
  suppliers?: ReadonlyMap<string, { name: string }>,
): Row[] {
  const product = (r: { productId?: string; quantity?: number }): Row | false =>
    r.productId !== undefined && [
      sw.products.title,
      `${products?.get(r.productId)?.name ?? "?"} × ${r.quantity ?? ""}${
        products?.get(r.productId)?.unit ? ` ${products.get(r.productId)!.unit}` : ""
      }`,
    ];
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
        product(r),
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
        product(r),
        r.supplierId !== undefined && [
          sw.expense.supplier,
          suppliers?.get(r.supplierId)?.name ?? "?",
        ],
        (r.owed ?? 0) > 0 && [sw.expense.owedLabel, formatTsh(r.owed ?? 0)],
      );
      break;
    case "supplierPayment":
      rows.push(
        [sw.expense.supplier, suppliers?.get(r.supplierId)?.name ?? "?"],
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
    case "stockCount":
      rows.push(
        [sw.products.title, products?.get(r.productId)?.name ?? "?"],
        [sw.stockCount.counted, String(r.counted)],
        [
          sw.stockCount.difference,
          r.difference === 0
            ? sw.stockCount.same
            : r.difference > 0
              ? sw.stockCount.more(r.difference)
              : sw.stockCount.less(-r.difference),
        ],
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

/** The big round icon for the detail sheet. */
export function RecordBadge({ record, tone }: { record: LedgerRecord; tone: Tone }) {
  const Icon = recordIcon[record.type];
  return (
    <span
      className={cn("grid h-full w-full place-items-center rounded-full", toneLook[tone].circle)}
    >
      <Icon className="h-7 w-7" aria-hidden />
    </span>
  );
}

/** Title, amount, pills, a facts strip and every field (.dsheet contents). */
export function RecordDetails({
  record,
  customers,
  products,
  suppliers,
}: {
  record: LedgerRecord;
  customers: Map<string, Customer>;
  /** Product names by id, to name the product a record mentions. */
  products?: Map<string, { name: string; unit?: string | undefined }>;
  /** Supplier names by id, to name the supplier a record mentions. */
  suppliers?: ReadonlyMap<string, { name: string }>;
}) {
  const v = describeRecord(record, customers, suppliers);
  const look = toneLook[v.tone];
  const voided = record.voidedAt !== undefined;
  return (
    <>
      <h2 className={cn("text-center text-xl font-bold", voided && "line-through")}>{v.title}</h2>
      <p className="mb-3 mt-0.5 text-center text-sm text-muted-foreground">
        <b className={cn("tabular-nums", look.amount, voided && "line-through")}>{v.amount}</b> ·{" "}
        {formatDate(record.businessDate)}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Pill>{recordLabel(record)}</Pill>
        {v.detail && <Pill>{v.detail}</Pill>}
        {voided && <Pill className="bg-expense-soft text-expense">{sw.records.voided}</Pill>}
      </div>

      <div className="mt-4">
        <InfoStrip
          items={[
            { label: sw.records.amount, value: v.amount },
            { label: sw.common.date, value: formatDate(record.businessDate) },
            { label: sw.records.time, value: formatTime(record.createdAt) },
          ]}
        />
      </div>

      <SectionTitle>{sw.records.details}</SectionTitle>
      <Sheet>
        {recordRows(record, customers, products, suppliers).map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <span className="text-[13px] text-muted-foreground">{label}</span>
            <span className="text-right text-[14.5px] font-bold text-foreground">{value}</span>
          </div>
        ))}
      </Sheet>
    </>
  );
}
