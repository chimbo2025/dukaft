import { describe, expect, it } from "vitest";
import {
  cashPosition,
  closingDifference,
  customerBalance,
  customerBalances,
  daySummary,
  estimatedProfit,
  expectedCash,
  isMargin,
  moneyIn,
  moneyMovement,
  moneyOut,
  sumSummaries,
  supplierBalance,
} from "./ledger";
import { unpaidAmount, voidRecord, type LedgerRecord } from "./records";
import {
  cashWithdrawal,
  closing,
  expense,
  goodsWithdrawal,
  openingDebt,
  repayment,
  sale,
  supplierPayment,
  transfer,
} from "./test-records";

const D1 = "2026-12-01";
const D2 = "2026-12-02";
const D3 = "2026-12-03";

const voided = <T extends LedgerRecord>(r: T): T => {
  const result = voidRecord(r, "Nilikosea", new Date("2026-12-02T10:00:00Z"));
  if (!result.ok) throw new Error(result.error);
  return result.value;
};

describe("customer balance", () => {
  it("adds the unpaid part of a part-paid sale", () => {
    const s = sale(D1, { total: 18500, paidCash: 5000, paidMobile: 3000, customerId: "juma" });
    expect(unpaidAmount(s)).toBe(10500);
    expect(customerBalance([s], "juma")).toBe(10500);
  });

  it("subtracts partial repayments until the debt is cleared", () => {
    const records: LedgerRecord[] = [
      sale(D1, { total: 18500, paidCash: 0, customerId: "juma" }),
      repayment(D2, { customerId: "juma", amount: 3000 }),
    ];
    expect(customerBalance(records, "juma")).toBe(15500);
    records.push(repayment(D3, { customerId: "juma", amount: 15500, method: "mobile" }));
    expect(customerBalance(records, "juma")).toBe(0);
  });

  it("includes notebook debts without counting them as sales", () => {
    const records = [openingDebt(D1, { customerId: "haji", amount: 8000 })];
    expect(customerBalance(records, "haji")).toBe(8000);
    expect(daySummary(records, D1).sales).toBe(0);
  });

  it("keeps customers apart", () => {
    const balances = customerBalances([
      openingDebt(D1, { customerId: "a", amount: 1000 }),
      openingDebt(D1, { customerId: "b", amount: 2000 }),
      repayment(D2, { customerId: "a", amount: 400 }),
    ]);
    expect(Object.fromEntries(balances)).toEqual({ a: 600, b: 2000 });
  });

  it("is zero for a customer with no records", () => {
    expect(customerBalance([], "nobody")).toBe(0);
  });

  it("ignores a fully paid sale with a customer", () => {
    expect(customerBalance([sale(D1, { customerId: "juma" })], "juma")).toBe(0);
  });
});

describe("voids", () => {
  it("a voided credit sale no longer counts as debt or sales", () => {
    const s = voided(sale(D1, { total: 12500, paidCash: 0, customerId: "zainab" }));
    expect(customerBalance([s], "zainab")).toBe(0);
    expect(daySummary([s], D1).sales).toBe(0);
  });

  it("a voided repayment restores the balance", () => {
    const records = [openingDebt(D1), voided(repayment(D2, { amount: 3000 }))];
    expect(customerBalance(records, "zainab")).toBe(10000);
  });

  it("a correction replaces the voided amount", () => {
    const wrong = sale(D1, { total: 64000 });
    const right = sale(D1, { total: 6400, replacesId: wrong.id });
    expect(daySummary([voided(wrong), right], D1).sales).toBe(6400);
  });

  it("a voided record does not move money", () => {
    expect(moneyMovement(voided(expense(D1)), "cash")).toBe(0);
  });

  it("needs a reason and cannot void twice", () => {
    expect(voidRecord(sale(D1), "  ")).toEqual({ ok: false, error: "reason_required" });
    const once = voided(sale(D1));
    expect(voidRecord(once, "again")).toEqual({ ok: false, error: "already_voided" });
  });

  it("keeps the original details and records when and why", () => {
    const original = sale(D1);
    const v = voided(original);
    expect(v).toMatchObject({ ...original, voidReason: "Nilikosea" });
    expect(v.voidedAt).toBe("2026-12-02T10:00:00.000Z");
    expect(original.voidedAt).toBeUndefined();
  });
});

describe("transfers", () => {
  it("move money between cash and mobile without changing the total", () => {
    const t = transfer(D1, { amount: 20000, from: "cash", to: "mobile" });
    expect(moneyMovement(t, "cash")).toBe(-20000);
    expect(moneyMovement(t, "mobile")).toBe(20000);
  });

  it("are not counted as sales or expenses", () => {
    const s = daySummary([transfer(D1)], D1);
    expect(s.sales + s.runningExpenses + s.stockPurchases).toBe(0);
    expect(s.cashOut).toBe(20000);
    expect(s.mobileIn).toBe(20000);
    expect(s.transfers).toBe(20000);
    expect(moneyIn(s)).toBe(0);
    expect(moneyOut(s)).toBe(0);
  });

  it("add up across days", () => {
    const total = sumSummaries([
      daySummary([sale(D1, { total: 100, paidCash: 100 })], D1),
      daySummary([sale(D2, { total: 50, paidCash: 0, paidMobile: 50 })], D2),
    ]);
    expect(total.sales).toBe(150);
    expect(moneyIn(total)).toBe(150);
  });

  it("can go from mobile to cash", () => {
    const t = transfer(D1, { amount: 5000, from: "mobile", to: "cash" });
    expect(moneyMovement(t, "cash")).toBe(5000);
    expect(moneyMovement(t, "mobile")).toBe(-5000);
  });
});

describe("day summary", () => {
  const records: LedgerRecord[] = [
    sale(D1, { total: 6400, paidCash: 6400 }),
    sale(D1, { total: 3200, paidCash: 0, paidMobile: 3200 }),
    sale(D1, { total: 12500, paidCash: 2500, customerId: "zainab" }),
    repayment(D1, { amount: 3000, method: "mobile" }),
    expense(D1, { amount: 10000, category: "running" }),
    expense(D1, { amount: 85000, category: "stock", method: "mobile" }),
    cashWithdrawal(D1, 5000),
    goodsWithdrawal(D1, 2600),
    sale(D2, { total: 999 }),
  ];

  it("totals one day only, splitting credit, stock and household use", () => {
    expect(daySummary(records, D1)).toEqual({
      sales: 22100,
      creditGiven: 10000,
      repayments: 3000,
      runningExpenses: 10000,
      stockPurchases: 85000,
      householdMoney: 5000,
      householdGoods: 2600,
      transfers: 0,
      cashIn: 6400 + 2500,
      cashOut: 10000 + 5000,
      mobileIn: 3200 + 3000,
      mobileOut: 85000,
    });
  });

  it("household goods move no money", () => {
    expect(moneyMovement(goodsWithdrawal(D1), "cash")).toBe(0);
    expect(moneyMovement(goodsWithdrawal(D1), "mobile")).toBe(0);
  });
});

describe("expected cash", () => {
  const shop = { openingCash: 50000, openingDate: D1 };

  it("starts from the opening cash and counts the opening day", () => {
    const records = [sale(D1, { paidCash: 6400, total: 6400 }), expense(D1, { amount: 10000 })];
    expect(expectedCash(records, shop, D1)).toBe(50000 + 6400 - 10000);
  });

  it("counts only cash, not mobile money or credit", () => {
    const records = [
      sale(D1, { total: 10000, paidCash: 4000, paidMobile: 3000, customerId: "juma" }),
      repayment(D1, { amount: 2000, method: "cash" }),
      repayment(D1, { amount: 1000, method: "mobile" }),
      expense(D1, { amount: 500, method: "mobile" }),
    ];
    expect(expectedCash(records, shop, D1)).toBe(50000 + 4000 + 2000);
  });

  it("includes household cash and transfers", () => {
    const records = [
      cashWithdrawal(D1, 5000),
      goodsWithdrawal(D1, 2600),
      transfer(D1, { amount: 20000, from: "cash", to: "mobile" }),
      transfer(D1, { amount: 3000, from: "mobile", to: "cash" }),
    ];
    expect(expectedCash(records, shop, D1)).toBe(50000 - 5000 - 20000 + 3000);
  });

  it("restarts from the counted cash of the last closing", () => {
    const records = [
      sale(D1, { total: 6400, paidCash: 6400 }),
      closing(D1, { expectedCash: 56400, countedCash: 56000 }),
      sale(D2, { total: 1000, paidCash: 1000 }),
    ];
    expect(expectedCash(records, shop, D2)).toBe(56000 + 1000);
  });

  it("uses the opening cash again if the only closing is voided", () => {
    const records = [
      voided(closing(D1, { countedCash: 1 })),
      sale(D2, { paidCash: 1000, total: 1000 }),
    ];
    expect(expectedCash(records, shop, D2)).toBe(50000 + 1000);
  });

  it("ignores a closing on the day being calculated", () => {
    const records = [sale(D2, { paidCash: 1000, total: 1000 }), closing(D2, { countedCash: 7 })];
    expect(expectedCash(records, shop, D2)).toBe(51000);
  });

  it("carries across days without a closing", () => {
    const records = [
      sale(D1, { paidCash: 100, total: 100 }),
      sale(D3, { paidCash: 200, total: 200 }),
    ];
    expect(expectedCash(records, shop, D2)).toBe(50100);
    expect(expectedCash(records, shop, D3)).toBe(50300);
  });

  it("explains itself: start plus each kind of cash in, minus cash out", () => {
    const records = [
      sale(D1, { total: 6400, paidCash: 6400 }),
      closing(D1, { countedCash: 56000 }),
      sale(D2, { total: 3000, paidCash: 1000, customerId: "juma" }),
      repayment(D2, { amount: 2000 }),
      expense(D2, { amount: 500 }),
      cashWithdrawal(D2, 700),
      transfer(D2, { amount: 4000, from: "mobile", to: "cash" }),
      transfer(D2, { amount: 100, from: "cash", to: "mobile" }),
    ];
    const p = cashPosition(records, shop, D2);
    expect(p).toEqual({
      start: 56000,
      lastClosingDate: D1,
      breakdown: {
        sales: 1000,
        repayments: 2000,
        transfersIn: 4000,
        expenses: 500,
        household: 700,
        transfersOut: 100,
      },
      expected: 56000 + 1000 + 2000 + 4000 - 500 - 700 - 100,
    });
    expect(p.expected).toBe(expectedCash(records, shop, D2));
  });

  it("ignores records before the opening date", () => {
    const records = [sale("2026-11-30", { paidCash: 9999, total: 9999 })];
    expect(expectedCash(records, shop, D1)).toBe(50000);
  });
});

describe("closing difference", () => {
  it("is positive for extra cash and negative for missing cash", () => {
    expect(closingDifference({ expectedCash: 56400, countedCash: 56000 })).toBe(-400);
    expect(closingDifference({ expectedCash: 1000, countedCash: 1500 })).toBe(500);
  });
});

describe("estimated profit", () => {
  it("is sales times the margin, less running expenses only", () => {
    const s = { sales: 100_000, runningExpenses: 5_000 };
    expect(estimatedProfit(s, 20)).toBe(15_000);
    expect(estimatedProfit(s, undefined)).toBeNull();
  });

  it("rounds to the shilling like the server", () => {
    expect(estimatedProfit({ sales: 1_250, runningExpenses: 0 }, 15)).toBe(188);
    expect(estimatedProfit({ sales: 1_230, runningExpenses: 0 }, 15)).toBe(185);
  });

  it("can be a loss", () => {
    expect(estimatedProfit({ sales: 10_000, runningExpenses: 3_000 }, 10)).toBe(-2_000);
  });

  it("takes a whole margin from 1 to 90", () => {
    for (const ok of [1, 20, 90]) expect(isMargin(ok)).toBe(true);
    for (const bad of [0, 91, 20.5, "20", null, undefined, Number.NaN])
      expect(isMargin(bad)).toBe(false);
  });
});

describe("buying from a supplier on credit", () => {
  const shop = { openingCash: 50000, openingDate: D1 };
  // The server's story (docs/12-units-and-suppliers.md, task 5): 40,000 bought,
  // 30,000 of it owed, the rest paid in cash; then 5,000 paid by mobile money.
  const story = () => [
    expense(D1, { category: "stock", amount: 40000, supplierId: "bakhresa", owed: 30000 }),
    supplierPayment(D1, { amount: 5000, method: "mobile" }),
  ];

  it("works out what is owed", () => {
    expect(supplierBalance(story(), "bakhresa")).toBe(25000);
    expect(supplierBalance(story(), "azam")).toBe(0);
  });

  it("ignores voided purchases and payments", () => {
    const [purchase, payment] = story() as [LedgerRecord, LedgerRecord];
    expect(supplierBalance([voided(purchase), payment], "bakhresa")).toBe(-5000);
    expect(supplierBalance([purchase, voided(payment)], "bakhresa")).toBe(30000);
  });

  it("only the paid part of a purchase leaves the drawer, and a payment leaves its account", () => {
    const s = daySummary(story(), D1);
    expect(s).toMatchObject({
      stockPurchases: 40000,
      cashOut: 10000,
      mobileOut: 5000,
      runningExpenses: 0,
    });
    expect(expectedCash(story(), shop, D1)).toBe(40000);
    expect(cashPosition(story(), shop, D1).breakdown.expenses).toBe(10000);
  });

  it("a payment in cash comes out of the drawer", () => {
    const records = [...story(), supplierPayment(D1, { amount: 2000, method: "cash" })];
    expect(expectedCash(records, shop, D1)).toBe(38000);
    expect(moneyMovement(records[2]!, "cash")).toBe(-2000);
  });
});
