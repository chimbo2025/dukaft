import { describe, expect, it } from "vitest";
import type { Product } from "./records";
import { voidRecord } from "./records";
import { realProfit } from "./real-profit";
import { sale } from "./test-records";

const DAY = "2026-12-07";
const product = (id: string, o: Partial<Product> = {}): Product => ({
  id,
  shopId: "shop",
  name: id,
  trackStock: false,
  openingStock: 0,
  createdAt: "2026-12-01T08:00:00.000Z",
  ...o,
});

// The same story as the server's tests/test_real_profit.py.
describe("realProfit", () => {
  const products = [
    product("sukari", { cost: 2500 }),
    product("unga"),
    product("mchele", { cost: 1000, archivedAt: "2026-12-05T08:00:00.000Z" }),
  ];
  const voided = voidRecord(sale(DAY, { total: 3000, productId: "sukari", quantity: 1 }), "makosa");
  if (!voided.ok) throw new Error(voided.error);
  const records = [
    sale(DAY, { total: 9000, productId: "sukari", quantity: 3 }), // 9000 - 7500 = 1500
    sale(DAY, { total: 5000, productId: "sukari", quantity: 2 }), // 5000 - 5000 = 0
    sale(DAY, { total: 3000, productId: "mchele", quantity: 2 }), // archived product still counts: 1000
    sale(DAY, { total: 2000, productId: "unga", quantity: 1 }), // no cost: left out
    sale(DAY, { total: 1000 }), // no product: left out
    voided.value, // voided: ignored
  ];

  it("adds total - cost x quantity for sales of products with a cost", () => {
    expect(realProfit(records, products)).toEqual({
      profit: 2500,
      counted: 3,
      leftOut: 2,
      soldTotal: 17000,
    });
  });

  it("can be negative, and is zero with nothing to count", () => {
    const loss = [sale(DAY, { total: 2000, productId: "sukari", quantity: 1 })];
    expect(realProfit(loss, products).profit).toBe(-500);
    expect(realProfit([], products)).toEqual({ profit: 0, counted: 0, leftOut: 0, soldTotal: 0 });
  });

  it("ignores everything but sales", () => {
    const expense = { ...records[0]!, type: "expense" } as never;
    expect(realProfit([expense], products).counted).toBe(0);
  });
});
