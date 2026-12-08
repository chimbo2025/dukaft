import { closingDifference } from "@/domain/ledger";
import { formatTsh } from "@/domain/money";
import { unpaidAmount, type Customer, type LedgerRecord } from "@/domain/records";
import { formatDate, formatTime, recordLabel, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { describeRecord } from "./describe";
import { recordIcon, toneLook } from "./look";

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
  const v = describeRecord(record, customers);
  const look = toneLook[v.tone];
  const Icon = recordIcon[record.type];
  const voided = record.voidedAt !== undefined;
  return (
    // Detail sheet with the icon overlapping its top, as in the references.
    <section className="glass relative mt-12 rounded-[2rem] px-5 pb-3 pt-14">
      <span
        className={cn(
          "absolute -top-10 left-1/2 grid h-20 w-20 -translate-x-1/2 place-items-center rounded-full ring-[6px] ring-background",
          look.circle,
        )}
      >
        <Icon className="h-8 w-8" aria-hidden />
      </span>
      <div className="text-center">
        <p className={cn("text-xl font-extrabold text-foreground", voided && "line-through")}>
          {v.title}
        </p>
        <p
          className={cn(
            "mt-1 text-[1.75rem] font-extrabold leading-tight tabular-nums tracking-tight",
            look.amount,
            voided && "line-through",
          )}
        >
          {v.amount}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <span className="rounded-full bg-secondary px-3 py-1.5 text-sm font-bold text-secondary-foreground">
            {recordLabel(record)}
          </span>
          <span className="rounded-full bg-secondary px-3 py-1.5 text-sm font-bold text-secondary-foreground">
            {formatDate(record.businessDate)}
          </span>
        </div>
      </div>
      <dl className="mt-4 divide-y divide-border">
        {recordRows(record, customers).map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-right text-base font-extrabold text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
