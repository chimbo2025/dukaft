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

/** Signed change a record makes to money held by one method (+ in, − out). */
export function moneyMovement(record: LedgerRecord, method: Method): number {
  if (!isActive(record)) return 0;
  switch (record.type) {
    case "sale":
      return method === "cash" ? record.paidCash : record.paidMobile;
    case "repayment":
      return record.method === method ? record.amount : 0;
    case "expense":
      return record.method === method ? -record.amount : 0;
    case "withdrawal":
      return record.form === "money" && record.method === method ? -record.amount : 0;
    case "transfer":
      return (
        (record.to === method ? record.amount : 0) - (record.from === method ? record.amount : 0)
      );
    case "openingDebt":
    case "dayClosing":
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

/**
 * Cash that should be in the drawer at the end of `date`.
 *
 * Starts from the last day closing before `date` (its counted cash), or from
 * the shop's opening cash, then adds every cash movement after it up to and
 * including `date`. A closing dated `date` itself is ignored, so this also
 * gives the figure to show while closing that day.
 */
export function expectedCash(
  records: readonly LedgerRecord[],
  shop: Pick<Shop, "openingCash" | "openingDate">,
  date: string,
): number {
  let start = shop.openingCash;
  // Records after this date (exclusive) count. The opening count is taken at
  // the start of the opening date, so that day's records count.
  let after = addDays(shop.openingDate, -1);

  for (const r of records) {
    if (r.type === "dayClosing" && isActive(r) && r.businessDate < date && r.businessDate > after) {
      start = r.countedCash;
      after = r.businessDate;
    }
  }

  let cash = start;
  for (const r of records) {
    if (r.businessDate > after && r.businessDate <= date) cash += moneyMovement(r, "cash");
  }
  return cash;
}

/** Counted minus expected: positive means extra cash, negative means cash missing. */
export function closingDifference(closing: { expectedCash: number; countedCash: number }): number {
  return closing.countedCash - closing.expectedCash;
}

/** The active closing for a date, if the day has been closed. */
export function closingFor(records: readonly LedgerRecord[], date: string) {
  return records.find((r) => r.type === "dayClosing" && isActive(r) && r.businessDate === date);
}
