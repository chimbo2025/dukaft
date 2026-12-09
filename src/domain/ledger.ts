/**
 * Money calculations over ledger records. Totals and balances are always
 * worked out from the records, never stored. Voided records are ignored.
 * Rules: docs/01-data-model.md.
 */
import { addDays } from "./dates";
import { isActive, unpaidAmount, type LedgerRecord, type Method, type Shop } from "./records";

/** What a customer owes: opening debts + unpaid parts of sales − repayments. */
export function customerBalance(records: readonly LedgerRecord[], customerId: string): number {
  return customerBalances(records).get(customerId) ?? 0;
}

/** Balance for every customer who has any active debt record. */
export function customerBalances(records: readonly LedgerRecord[]): Map<string, number> {
  const balances = new Map<string, number>();
  const add = (customerId: string, amount: number) =>
    balances.set(customerId, (balances.get(customerId) ?? 0) + amount);

  for (const r of records) {
    if (!isActive(r)) continue;
    if (r.type === "sale" && r.customerId !== undefined && unpaidAmount(r) > 0) {
      add(r.customerId, unpaidAmount(r));
    } else if (r.type === "openingDebt") {
      add(r.customerId, r.amount);
    } else if (r.type === "repayment") {
      add(r.customerId, -r.amount);
    }
  }
  return balances;
}

/** What the shop owes a supplier: unpaid parts of stock purchases less payments. */
export function supplierBalance(records: readonly LedgerRecord[], supplierId: string): number {
  return supplierBalances(records).get(supplierId) ?? 0;
}

/** What the shop owes every supplier who has any active credit or payment. */
export function supplierBalances(records: readonly LedgerRecord[]): Map<string, number> {
  const balances = new Map<string, number>();
  const add = (supplierId: string, amount: number) =>
    balances.set(supplierId, (balances.get(supplierId) ?? 0) + amount);
  for (const r of records) {
    if (!isActive(r)) continue;
    if (r.type === "expense" && r.supplierId !== undefined && (r.owed ?? 0) > 0) {
      add(r.supplierId, r.owed ?? 0);
    } else if (r.type === "supplierPayment") {
      add(r.supplierId, -r.amount);
    }
  }
  return balances;
}

/** Signed change a record makes to money held by one method (+ in, − out). */
export function moneyMovement(record: LedgerRecord, method: Method): number {
  if (!isActive(record)) return 0;
  switch (record.type) {
    case "sale":
      return method === "cash" ? record.paidCash : record.paidMobile;
    case "repayment":
      return record.method === method ? record.amount : 0;
    case "expense":
      // Only the part paid now leaves; the rest is owed to the supplier.
      return record.method === method ? -(record.amount - (record.owed ?? 0)) : 0;
    case "supplierPayment":
      return record.method === method ? -record.amount : 0;
    case "withdrawal":
      return record.form === "money" && record.method === method ? -record.amount : 0;
    case "transfer":
      return (
        (record.to === method ? record.amount : 0) - (record.from === method ? record.amount : 0)
      );
    case "openingDebt":
    case "dayClosing":
    case "stockCount":
      return 0;
  }
}

export type DaySummary = {
  /** All sales, paid or on credit. */
  sales: number;
  /** Part of today's sales left unpaid. */
  creditGiven: number;
  repayments: number;
  runningExpenses: number;
  stockPurchases: number;
  householdMoney: number;
  householdGoods: number;
  /** Moved between cash and mobile money; included in the in/out figures below. */
  transfers: number;
  cashIn: number;
  cashOut: number;
  mobileIn: number;
  mobileOut: number;
};

/** Totals for one business date. Transfers count in cash and mobile in/out, not elsewhere. */
export function daySummary(records: readonly LedgerRecord[], date: string): DaySummary {
  const s: DaySummary = {
    sales: 0,
    creditGiven: 0,
    repayments: 0,
    runningExpenses: 0,
    stockPurchases: 0,
    householdMoney: 0,
    householdGoods: 0,
    transfers: 0,
    cashIn: 0,
    cashOut: 0,
    mobileIn: 0,
    mobileOut: 0,
  };
  for (const r of records) {
    if (!isActive(r) || r.businessDate !== date) continue;
    if (r.type === "sale") {
      s.sales += r.total;
      s.creditGiven += unpaidAmount(r);
    } else if (r.type === "repayment") {
      s.repayments += r.amount;
    } else if (r.type === "expense") {
      if (r.category === "stock") s.stockPurchases += r.amount;
      else s.runningExpenses += r.amount;
    } else if (r.type === "withdrawal") {
      if (r.form === "money") s.householdMoney += r.amount;
      else s.householdGoods += r.amount;
    } else if (r.type === "transfer") {
      s.transfers += r.amount;
    }
    const cash = moneyMovement(r, "cash");
    const mobile = moneyMovement(r, "mobile");
    if (cash > 0) s.cashIn += cash;
    else s.cashOut -= cash;
    if (mobile > 0) s.mobileIn += mobile;
    else s.mobileOut -= mobile;
  }
  return s;
}

export type CashBreakdown = {
  sales: number;
  repayments: number;
  transfersIn: number;
  expenses: number;
  household: number;
  transfersOut: number;
};

export type CashPosition = {
  /** Counted cash of the last closing before `date`, or the shop's opening cash. */
  start: number;
  /** Business date of that closing, or undefined when starting from opening cash. */
  lastClosingDate: string | undefined;
  breakdown: CashBreakdown;
  /** start + money in − money out. */
  expected: number;
};

/**
 * Cash that should be in the drawer at the end of `date`, and how it adds up.
 *
 * Starts from the last day closing before `date` (its counted cash), or from
 * the shop's opening cash, then adds every cash movement after it up to and
 * including `date`. A closing dated `date` itself is ignored, so this also
 * gives the figure to show while closing that day.
 */
export function cashPosition(
  records: readonly LedgerRecord[],
  shop: Pick<Shop, "openingCash" | "openingDate">,
  date: string,
): CashPosition {
  let start = shop.openingCash;
  let lastClosingDate: string | undefined;
  // Records after this date (exclusive) count. The opening count is taken at
  // the start of the opening date, so that day's records count.
  let after = addDays(shop.openingDate, -1);

  for (const r of records) {
    if (r.type === "dayClosing" && isActive(r) && r.businessDate < date && r.businessDate > after) {
      start = r.countedCash;
      lastClosingDate = r.businessDate;
      after = r.businessDate;
    }
  }

  const b: CashBreakdown = {
    sales: 0,
    repayments: 0,
    transfersIn: 0,
    expenses: 0,
    household: 0,
    transfersOut: 0,
  };
  for (const r of records) {
    if (r.businessDate <= after || r.businessDate > date) continue;
    const cash = moneyMovement(r, "cash");
    if (cash === 0) continue;
    if (r.type === "sale") b.sales += cash;
    else if (r.type === "repayment") b.repayments += cash;
    // Paying a supplier is cash spent: it joins the expenses line.
    else if (r.type === "expense" || r.type === "supplierPayment") b.expenses -= cash;
    else if (r.type === "withdrawal") b.household -= cash;
    else if (r.type === "transfer") {
      if (cash > 0) b.transfersIn += cash;
      else b.transfersOut -= cash;
    }
  }
  const expected =
    start + b.sales + b.repayments + b.transfersIn - b.expenses - b.household - b.transfersOut;
  return { start, lastClosingDate, breakdown: b, expected };
}

/** Cash that should be in the drawer at the end of `date`. See cashPosition. */
export function expectedCash(
  records: readonly LedgerRecord[],
  shop: Pick<Shop, "openingCash" | "openingDate">,
  date: string,
): number {
  return cashPosition(records, shop, date).expected;
}

/** Counted minus expected: positive means extra cash, negative means cash missing. */
export function closingDifference(closing: { expectedCash: number; countedCash: number }): number {
  return closing.countedCash - closing.expectedCash;
}

/** The active closing for a date, if the day has been closed. */
export function closingFor(records: readonly LedgerRecord[], date: string) {
  return records.find((r) => r.type === "dayClosing" && isActive(r) && r.businessDate === date);
}

/** Money that came into the shop, leaving out moves between cash and mobile money. */
export function moneyIn(s: DaySummary): number {
  return s.cashIn + s.mobileIn - s.transfers;
}

/** Money that left the shop, leaving out moves between cash and mobile money. */
export function moneyOut(s: DaySummary): number {
  return s.cashOut + s.mobileOut - s.transfers;
}

/** Adds day summaries together, for weekly and monthly reports. */
export function sumSummaries(list: readonly DaySummary[]): DaySummary {
  const total = { ...list[0]! };
  for (const key of Object.keys(total) as (keyof DaySummary)[]) {
    total[key] = list.reduce((sum, s) => sum + s[key], 0);
  }
  return total;
}

// --- estimated profit (docs/01-data-model.md, "Profit") -----------------------

export const MARGIN_MIN = 1;
export const MARGIN_MAX = 90;

export function isMargin(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= MARGIN_MIN && (value as number) <= MARGIN_MAX
  );
}

/**
 * Sales times the shop's margin, less running expenses, rounded to the
 * shilling; null without a margin. Stock purchases are left out: the margin
 * already counts what the goods cost. The server works it out the same way.
 */
export function estimatedProfit(
  s: Pick<DaySummary, "sales" | "runningExpenses">,
  margin: number | undefined,
): number | null {
  if (margin === undefined) return null;
  return marginOf(s.sales, margin) - s.runningExpenses;
}

/** The margin's share of sales, rounded to the shilling (half up, like the server). */
export function marginOf(sales: number, margin: number): number {
  return Math.floor((sales * margin + 50) / 100);
}
