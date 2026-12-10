/**
 * Ledger records, as defined in docs/01-data-model.md.
 *
 * Amounts are whole shillings. Records are never edited or deleted: a
 * mistake is voided (see voidRecord) and a corrected record points to it
 * through `replacesId`. Only Shop and Customer can be edited.
 */

export type Method = "cash" | "mobile";

type RecordBase = {
  id: string;
  shopId: string;
  /** Shop's calendar date, `YYYY-MM-DD` in shop time. */
  businessDate: string;
  /** Device timestamp, ISO 8601. */
  createdAt: string;
  voidedAt?: string;
  voidReason?: string;
  /** The voided record this one corrects. */
  replacesId?: string;
};

export type Sale = RecordBase & {
  type: "sale";
  description: string;
  total: number;
  paidCash: number;
  paidMobile: number;
  /** Required when part of the total is unpaid (credit). */
  customerId?: string;
  /** A product of the shop and how many were sold; both or neither (docs/10-products.md). */
  productId?: string;
  quantity?: number;
};

/** Debt copied from the paper notebook when the shop starts. Not a sale. */
export type OpeningDebt = RecordBase & {
  type: "openingDebt";
  customerId: string;
  amount: number;
};

export type Repayment = RecordBase & {
  type: "repayment";
  customerId: string;
  amount: number;
  method: Method;
};

export type ExpenseCategory = "running" | "stock";

export type Expense = RecordBase & {
  type: "expense";
  description: string;
  amount: number;
  method: Method;
  /** `stock` is buying goods to sell; `running` is everything else (rent, power, transport). */
  category: ExpenseCategory;
  /** A stock purchase may name the product bought and how many; both or neither. */
  productId?: string;
  quantity?: number;
  /**
   * A stock purchase may be bought on credit from a supplier: `owed` is the part
   * not paid yet (0 to `amount`; more than 0 needs a supplier). Only `amount - owed`
   * leaves the drawer or the account now (docs/12-units-and-suppliers.md).
   */
  supplierId?: string;
  owed?: number;
};

/** Money paid to a supplier against what the shop owes them. */
export type SupplierPayment = RecordBase & {
  type: "supplierPayment";
  supplierId: string;
  amount: number;
  method: Method;
};

/** Household use of shop money or goods. */
export type Withdrawal = RecordBase & {
  type: "withdrawal";
  description: string;
  amount: number;
} & ({ form: "money"; method: Method } | { form: "goods" });

/** Moving money between the cash drawer and mobile money. */
export type Transfer = RecordBase & {
  type: "transfer";
  amount: number;
  from: Method;
  to: Method;
};

export type DayClosing = RecordBase & {
  type: "dayClosing";
  /** Snapshot of the calculated cash at the moment of closing. */
  expectedCash: number;
  countedCash: number;
  note?: string;
};

/**
 * Counting the shelf (docs/11-stock-follow-ups.md): what was found for a
 * product that tracks stock, and how far that was from the stock on hand at
 * the time. Stock on hand adds the differences of active counts.
 */
export type StockCount = RecordBase & {
  type: "stockCount";
  productId: string;
  /** Found on the shelf; 0 or more. */
  counted: number;
  /** `counted` minus the stock on hand when counted; may be negative. */
  difference: number;
};

export type LedgerRecord =
  | Sale
  | OpeningDebt
  | Repayment
  | Expense
  | Withdrawal
  | Transfer
  | DayClosing
  | StockCount
  | SupplierPayment;

export type RecordType = LedgerRecord["type"];

export type Shop = {
  id: string;
  name: string;
  location: string;
  /** Cash in the drawer when the shop started using the app. */
  openingCash: number;
  /** Business date of the opening cash count. */
  openingDate: string;
  createdAt: string;
  /** Sample shop for trying the app; can be cleared to start for real. */
  demo?: boolean;
  /**
   * Out of every 100 shillings of sales, how many are profit (1 to 90), for
   * the estimated profit (docs/01-data-model.md, "Profit"). Absent until set.
   */
  margin?: number;
};

/**
 * Who the shop buys stock from (docs/12-units-and-suppliers.md). Edited like a
 * customer; only owners and managers have suppliers.
 */
export type Supplier = {
  id: string;
  shopId: string;
  name: string;
  phone?: string;
  createdAt: string;
};

export type Customer = {
  id: string;
  shopId: string;
  name: string;
  phone?: string;
  createdAt: string;
};

/**
 * What a shop sells (docs/10-products.md). Edited like a customer and never
 * deleted: archiving hides a product from pickers and keeps the history.
 */
export type Product = {
  id: string;
  shopId: string;
  name: string;
  /** Selling price in whole shillings. */
  price?: number;
  /** Buying price in whole shillings. */
  cost?: number;
  /** Whether the shop counts how many are left. */
  trackStock: boolean;
  /** The count when tracking started. */
  openingStock: number;
  /** Warn when the stock on hand is at or below this (docs/11-stock-follow-ups.md). */
  lowStockAt?: number;
  /** What it is counted in: kilo, pakiti... A label only (docs/12-units-and-suppliers.md). */
  unit?: string;
  /** The printed code, found by scanning (docs/13-barcodes.md). */
  barcode?: string;
  archivedAt?: string;
  createdAt: string;
};

export function createId(): string {
  return crypto.randomUUID();
}

/** A new record as a form produces it, before the ledger adds id, shop and time. */
export type NewRecord = LedgerRecord extends infer R
  ? R extends LedgerRecord
    ? Omit<
        R,
        | "id"
        | "shopId"
        | "createdAt"
        | "voidedAt"
        | "voidReason"
        // The ledger works out a count's difference when it saves it.
        | (R extends { type: "stockCount" } ? "difference" : never)
      >
    : never
  : never;

export function isActive(record: LedgerRecord): boolean {
  return record.voidedAt === undefined;
}

/** The unpaid (credit) part of a sale. */
export function unpaidAmount(sale: Sale): number {
  return sale.total - sale.paidCash - sale.paidMobile;
}

export type VoidError = "already_voided" | "reason_required";

/** Returns a voided copy of the record. The original stays in the history. */
export function voidRecord<T extends LedgerRecord>(
  record: T,
  reason: string,
  now: Date = new Date(),
): { ok: true; value: T } | { ok: false; error: VoidError } {
  if (!isActive(record)) return { ok: false, error: "already_voided" };
  const trimmed = reason.trim();
  if (!trimmed) return { ok: false, error: "reason_required" };
  return { ok: true, value: { ...record, voidedAt: now.toISOString(), voidReason: trimmed } };
}
