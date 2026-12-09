import { describe, expect, it } from "vitest";
import { voidRecord, type Expense, type LedgerRecord, type StockCount } from "./records";
import {
  closing,
  expense,
  goodsWithdrawal,
  openingDebt,
  repayment,
  supplierPayment,
  sale,
  transfer,
} from "./test-records";
import { validateRecord, type ValidationContext } from "./validation";

const TODAY = "2026-12-07";
const ctx = (records: LedgerRecord[] = []): ValidationContext => ({
  records,
  customerIds: new Set(["zainab", "juma"]),
  productIds: new Set(["sukari", "mchele", "mifuko"]),
  supplierIds: new Set(["bakhresa", "azam"]),
  trackedProductIds: new Set(["sukari", "mchele"]),
  today: TODAY,
});

describe("validateRecord", () => {
  it("accepts valid records of every type", () => {
    const records: LedgerRecord[] = [openingDebt(TODAY)];
    for (const r of [
      sale(TODAY),
      sale(TODAY, { total: 18500, paidCash: 3000, customerId: "juma" }),
      repayment(TODAY, { amount: 10000 }),
      expense(TODAY),
      goodsWithdrawal(TODAY),
      transfer(TODAY),
      closing(TODAY, { expectedCash: 5000, countedCash: 0 }),
    ]) {
      expect(validateRecord(r, ctx(records)), r.type).toEqual([]);
    }
  });

  it("rejects future and impossible dates", () => {
    expect(validateRecord(sale("2026-12-08"), ctx())).toEqual(["date_future"]);
    expect(validateRecord(sale("2026-02-30"), ctx())).toEqual(["date_invalid"]);
  });

  it("requires a customer for credit", () => {
    expect(validateRecord(sale(TODAY, { paidCash: 1000 }), ctx())).toEqual([
      "credit_needs_customer",
    ]);
  });

  it("rejects paying more than the total", () => {
    expect(validateRecord(sale(TODAY, { paidCash: 6400, paidMobile: 100 }), ctx())).toEqual([
      "overpaid",
    ]);
  });

  it("rejects zero, negative, fractional and huge amounts", () => {
    for (const total of [0, -5, 6400.5, 1_000_000_000]) {
      expect(
        validateRecord(sale(TODAY, { total, paidCash: 0, customerId: "juma" }), ctx()),
      ).toContain("amount_invalid");
    }
    expect(validateRecord(expense(TODAY, { amount: 0 }), ctx())).toEqual(["amount_invalid"]);
  });

  it("requires a description", () => {
    expect(validateRecord(expense(TODAY, { description: "  " }), ctx())).toEqual([
      "description_required",
    ]);
  });

  it("rejects an unknown customer", () => {
    expect(validateRecord(openingDebt(TODAY, { customerId: "ghost" }), ctx())).toEqual([
      "unknown_customer",
    ]);
  });

  it("rejects a repayment larger than the balance", () => {
    const records = [openingDebt(TODAY, { amount: 5000 })];
    expect(validateRecord(repayment(TODAY, { amount: 5000 }), ctx(records))).toEqual([]);
    expect(validateRecord(repayment(TODAY, { amount: 5001 }), ctx(records))).toEqual([
      "exceeds_balance",
    ]);
  });

  it("rejects a transfer to the same place", () => {
    expect(validateRecord(transfer(TODAY, { to: "cash" }), ctx())).toEqual(["same_account"]);
  });

  it("allows one closing per day, unless the earlier one was voided", () => {
    const first = closing(TODAY);
    expect(validateRecord(closing(TODAY), ctx([first]))).toEqual(["already_closed"]);
    const v = voidRecord(first, "Nimehesabu tena");
    if (!v.ok) throw new Error(v.error);
    expect(validateRecord(closing(TODAY), ctx([v.value]))).toEqual([]);
  });

  it("only lets a record replace a voided record of the same type", () => {
    const original = sale(TODAY);
    const v = voidRecord(original, "Bei si sahihi");
    if (!v.ok) throw new Error(v.error);
    expect(validateRecord(sale(TODAY, { replacesId: original.id }), ctx([v.value]))).toEqual([]);
    expect(validateRecord(sale(TODAY, { replacesId: original.id }), ctx([original]))).toEqual([
      "bad_replacement",
    ]);
    expect(validateRecord(expense(TODAY, { replacesId: original.id }), ctx([v.value]))).toEqual([
      "bad_replacement",
    ]);
    expect(validateRecord(sale(TODAY, { replacesId: "missing" }), ctx())).toEqual([
      "bad_replacement",
    ]);
  });

  it("rejects saving the same record twice", () => {
    const s = sale(TODAY);
    expect(validateRecord(s, ctx([s]))).toEqual(["duplicate_id"]);
  });

  it("reports several problems at once", () => {
    const errors = validateRecord(
      sale("2026-12-09", { description: "", total: 0, paidCash: 0 }),
      ctx(),
    );
    expect(errors).toEqual(
      expect.arrayContaining(["date_future", "description_required", "amount_invalid"]),
    );
  });

  describe("products on sales and stock purchases", () => {
    const stock = (o = {}) => expense(TODAY, { category: "stock", ...o });

    it("accepts a sale or a stock purchase that names a product and a quantity", () => {
      expect(validateRecord(sale(TODAY, { productId: "sukari", quantity: 3 }), ctx())).toEqual([]);
      expect(validateRecord(stock({ productId: "sukari", quantity: 20 }), ctx())).toEqual([]);
    });

    it("refuses a product that is not the shop's", () => {
      expect(validateRecord(sale(TODAY, { productId: "nope", quantity: 1 }), ctx())).toEqual([
        "unknown_product",
      ]);
    });

    it("needs a whole quantity of 1 or more, with the product", () => {
      for (const quantity of [0, -1, 1.5, 1_000_001]) {
        expect(validateRecord(sale(TODAY, { productId: "sukari", quantity }), ctx())).toEqual([
          "quantity_invalid",
        ]);
      }
      expect(validateRecord(sale(TODAY, { productId: "sukari" }), ctx())).toEqual([
        "quantity_required",
      ]);
      expect(validateRecord(sale(TODAY, { quantity: 2 }), ctx())).toEqual(["unknown_product"]);
    });

    it("lets only stock purchases name a product", () => {
      expect(validateRecord(expense(TODAY, { productId: "sukari", quantity: 1 }), ctx())).toEqual([
        "product_needs_stock_purchase",
      ]);
    });
  });

  describe("stock counts", () => {
    const counted = (o: Partial<StockCount> = {}): StockCount => ({
      id: "c1",
      shopId: "shop",
      createdAt: "2026-12-07T08:00:00.000Z",
      businessDate: TODAY,
      type: "stockCount",
      productId: "sukari",
      counted: 5,
      difference: -1,
      ...o,
    });

    it("accepts a count of a product that tracks stock, including a count of 0", () => {
      expect(validateRecord(counted(), ctx())).toEqual([]);
      expect(validateRecord(counted({ counted: 0, difference: -10 }), ctx())).toEqual([]);
    });

    it("needs one of the shop's products that keeps a stock count", () => {
      expect(validateRecord(counted({ productId: "nope" }), ctx())).toEqual(["unknown_product"]);
      expect(validateRecord(counted({ productId: "mifuko" }), ctx())).toEqual([
        "product_not_tracked",
      ]);
    });

    it("needs a whole number from 0 found on the shelf", () => {
      for (const n of [-1, 1.5, 1_000_001]) {
        expect(validateRecord(counted({ counted: n }), ctx())).toEqual(["count_invalid"]);
      }
    });
  });

  it("checks credit purchases from a supplier", () => {
    const stock = (o: Partial<Expense>) => expense(TODAY, { category: "stock", ...o });
    expect(validateRecord(stock({ supplierId: "bakhresa", owed: 4000 }), ctx())).toEqual([]);
    expect(validateRecord(stock({ supplierId: "nobody" }), ctx())).toEqual(["unknown_supplier"]);
    expect(validateRecord(stock({ owed: 4000 }), ctx())).toEqual(["unknown_supplier"]);
    expect(validateRecord(stock({ supplierId: "azam", owed: 10001 }), ctx())).toEqual([
      "owed_invalid",
    ]);
    expect(validateRecord(expense(TODAY, { supplierId: "azam" }), ctx())).toEqual([
      "supplier_needs_stock_purchase",
    ]);
  });

  it("a payment to a supplier cannot be more than is owed", () => {
    const records = [
      expense(TODAY, { category: "stock", amount: 9000, supplierId: "bakhresa", owed: 6000 }),
    ];
    const pay = (amount: number, supplierId = "bakhresa") =>
      validateRecord(supplierPayment(TODAY, { amount, supplierId }), ctx(records));
    expect(pay(6000)).toEqual([]);
    expect(pay(6001)).toEqual(["exceeds_owed"]);
    expect(pay(1, "azam")).toEqual(["exceeds_owed"]);
    expect(pay(1, "nobody")).toEqual(["unknown_supplier"]);
    expect(pay(0)).toEqual(["amount_invalid"]);
  });
});
