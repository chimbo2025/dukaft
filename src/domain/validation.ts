/**
 * Checks a new record before it is saved. Returns every problem found, so a
 * form can show them all. Error codes are turned into Swahili text by the UI.
 */
import { validateBusinessDate } from "./dates";
import { customerBalance, closingFor, supplierBalance } from "./ledger";
import { MAX_AMOUNT } from "./money";
import { unpaidAmount, type LedgerRecord } from "./records";

export type RecordError =
  | "date_required"
  | "date_invalid"
  | "date_future"
  | "duplicate_id"
  | "amount_invalid"
  | "description_required"
  | "overpaid"
  | "credit_needs_customer"
  | "unknown_customer"
  | "unknown_product"
  | "unknown_supplier"
  | "owed_invalid"
  | "exceeds_owed"
  | "supplier_needs_stock_purchase"
  | "quantity_invalid"
  | "quantity_required"
  | "count_invalid"
  | "product_not_tracked"
  | "product_needs_stock_purchase"
  | "exceeds_balance"
  | "same_account"
  | "already_closed"
  | "bad_replacement";

export type ValidationContext = {
  /** Records already saved for this shop, including voided ones. */
  records: readonly LedgerRecord[];
  /** Ids of the shop's customers. */
  customerIds: ReadonlySet<string>;
  /** Ids of the shop's products, archived ones too. */
  productIds: ReadonlySet<string>;
  /** Ids of the shop's suppliers. */
  supplierIds: ReadonlySet<string>;
  /** Ids of the products that keep a stock count; only those can be counted. */
  trackedProductIds: ReadonlySet<string>;
  /** Shop's today, `YYYY-MM-DD`. */
  today: string;
};

/** A whole number of shillings from 1 to MAX_AMOUNT. */
const isAmount = (n: number) => Number.isInteger(n) && n > 0 && n <= MAX_AMOUNT;
/** Like isAmount but zero is allowed (paid parts of a sale, counted cash). */
const isAmountOrZero = (n: number) => n === 0 || isAmount(n);
/** The most of one product a single record may name. */
export const MAX_QUANTITY = 1_000_000;

export function validateRecord(record: LedgerRecord, ctx: ValidationContext): RecordError[] {
  const errors = new Set<RecordError>();

  const date = validateBusinessDate(record.businessDate, ctx.today);
  if (!date.ok) errors.add(`date_${date.error}`);

  if (ctx.records.some((r) => r.id === record.id)) errors.add("duplicate_id");

  if (record.replacesId !== undefined) {
    const original = ctx.records.find((r) => r.id === record.replacesId);
    if (!original || original.voidedAt === undefined || original.type !== record.type) {
      errors.add("bad_replacement");
    }
  }

  const needsCustomer = (customerId: string | undefined) => {
    if (customerId === undefined) return;
    if (!ctx.customerIds.has(customerId)) errors.add("unknown_customer");
  };
  /** A product and its quantity come together: both or neither. */
  const checkProduct = (productId: string | undefined, quantity: number | undefined) => {
    if (productId === undefined && quantity === undefined) return;
    if (productId === undefined || !ctx.productIds.has(productId)) errors.add("unknown_product");
    if (quantity === undefined) errors.add("quantity_required");
    else if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      errors.add("quantity_invalid");
    }
  };
  const needsDescription = (text: string) => {
    if (!text.trim()) errors.add("description_required");
  };

  switch (record.type) {
    case "sale": {
      needsDescription(record.description);
      if (!isAmount(record.total)) errors.add("amount_invalid");
      if (!isAmountOrZero(record.paidCash) || !isAmountOrZero(record.paidMobile)) {
        errors.add("amount_invalid");
      }
      const unpaid = unpaidAmount(record);
      if (unpaid < 0) errors.add("overpaid");
      if (unpaid > 0 && record.customerId === undefined) errors.add("credit_needs_customer");
      needsCustomer(record.customerId);
      checkProduct(record.productId, record.quantity);
      break;
    }
    case "openingDebt":
      if (!isAmount(record.amount)) errors.add("amount_invalid");
      needsCustomer(record.customerId);
      break;
    case "repayment":
      if (!isAmount(record.amount)) errors.add("amount_invalid");
      needsCustomer(record.customerId);
      // Pilot rule: a repayment cannot be more than the customer owes.
      if (record.amount > customerBalance(ctx.records, record.customerId)) {
        errors.add("exceeds_balance");
      }
      break;
    case "expense":
      needsDescription(record.description);
      if (!isAmount(record.amount)) errors.add("amount_invalid");
      if (record.category === "stock") {
        checkProduct(record.productId, record.quantity);
        if (record.supplierId !== undefined && !ctx.supplierIds.has(record.supplierId)) {
          errors.add("unknown_supplier");
        }
        const owed = record.owed ?? 0;
        if (!Number.isInteger(owed) || owed < 0 || owed > record.amount) errors.add("owed_invalid");
        else if (owed > 0 && record.supplierId === undefined) errors.add("unknown_supplier");
      } else {
        if (record.productId !== undefined || record.quantity !== undefined) {
          errors.add("product_needs_stock_purchase");
        }
        if (record.supplierId !== undefined || (record.owed ?? 0) !== 0) {
          errors.add("supplier_needs_stock_purchase");
        }
      }
      break;
    case "supplierPayment":
      if (!isAmount(record.amount)) errors.add("amount_invalid");
      if (!ctx.supplierIds.has(record.supplierId)) errors.add("unknown_supplier");
      // Pilot rule, like a repayment: a payment cannot be more than is owed.
      else if (record.amount > supplierBalance(ctx.records, record.supplierId)) {
        errors.add("exceeds_owed");
      }
      break;
    case "withdrawal":
      needsDescription(record.description);
      if (!isAmount(record.amount)) errors.add("amount_invalid");
      break;
    case "transfer":
      if (!isAmount(record.amount)) errors.add("amount_invalid");
      if (record.from === record.to) errors.add("same_account");
      break;
    case "stockCount":
      if (!ctx.productIds.has(record.productId)) errors.add("unknown_product");
      else if (!ctx.trackedProductIds.has(record.productId)) errors.add("product_not_tracked");
      if (
        !Number.isInteger(record.counted) ||
        record.counted < 0 ||
        record.counted > MAX_QUANTITY
      ) {
        errors.add("count_invalid");
      }
      if (!Number.isInteger(record.difference)) errors.add("count_invalid");
      break;
    case "dayClosing":
      if (!isAmountOrZero(record.countedCash) || !Number.isInteger(record.expectedCash)) {
        errors.add("amount_invalid");
      }
      if (closingFor(ctx.records, record.businessDate)) errors.add("already_closed");
      break;
  }

  return [...errors];
}
