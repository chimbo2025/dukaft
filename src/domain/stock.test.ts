import { describe, expect, it } from "vitest";
import type { Product, StockCount } from "./records";
import { voidRecord } from "./records";
import { isLowStock, stockLevels } from "./stock";
import { expense, sale } from "./test-records";

const DAY = "2026-12-07";
const product = (id: string, o: Partial<Product> = {}): Product => ({
  id,
  shopId: "shop",
  name: id,
  trackStock: true,
  openingStock: 0,
  createdAt: "2026-12-01T08:00:00.000Z",
  ...o,
});
const bought = (productId: string, quantity: number) =>
  expense(DAY, { category: "stock", productId, quantity });
const sold = (productId: string, quantity: number) => sale(DAY, { productId, quantity });

describe("stockLevels (the same story as the server's tests/test_stock.py)", () => {
  it("is opening + bought - sold, and voided records do not count", () => {
    const voided = voidRecord(sold("sukari", 2), "makosa");
    if (!voided.ok) throw new Error(voided.error);
    const records = [bought("sukari", 20), sold("sukari", 5), sold("sukari", 3), voided.value];
    expect(stockLevels([product("sukari", { openingStock: 10 })], records).get("sukari")).toBe(22);
  });

  it("can go below zero", () => {
    const levels = stockLevels([product("sukari", { openingStock: 1 })], [sold("sukari", 4)]);
    expect(levels.get("sukari")).toBe(-3);
  });

  it("has no figure for a product that does not track stock", () => {
    expect(stockLevels([product("mifuko", { trackStock: false })], []).size).toBe(0);
  });

  it("keeps products apart and ignores running expenses and records without a product", () => {
    const records = [
      bought("unga", 5),
      sold("sukari", 1),
      expense(DAY, { category: "running", description: "Umeme" }),
      sale(DAY),
    ];
    const levels = stockLevels([product("unga"), product("sukari", { openingStock: 4 })], records);
    expect([levels.get("unga"), levels.get("sukari")]).toEqual([5, 3]);
  });
});

describe("stockLevels with counts (the same story as the server's tests/test_stock_counts.py)", () => {
  const found = (
    productId: string,
    counted: number,
    difference: number,
    voided = false,
  ): StockCount => ({
    id: `count-${counted}`,
    shopId: "shop",
    createdAt: "2026-12-07T08:00:00.000Z",
    businessDate: DAY,
    type: "stockCount",
    productId,
    counted,
    difference,
    ...(voided ? { voidedAt: "2026-12-07T09:00:00.000Z", voidReason: "makosa" } : {}),
  });
  const sukari = product("sukari", { openingStock: 10 });

  it("goes on from the counted number", () => {
    const records = [found("sukari", 20, 10), sold("sukari", 3), bought("sukari", 5)];
    expect(stockLevels([sukari], records).get("sukari")).toBe(22);
  });

  it("a voided count is undone", () => {
    expect(stockLevels([sukari], [found("sukari", 3, -7)]).get("sukari")).toBe(3);
    expect(stockLevels([sukari], [found("sukari", 3, -7, true)]).get("sukari")).toBe(10);
  });
});

describe("isLowStock", () => {
  const low = (p: Product, sold = 0) =>
    isLowStock(p, stockLevels([p], sold ? [sale(DAY, { productId: p.id, quantity: sold })] : []));

  it("is low at the level and below it, not above", () => {
    const p = product("sukari", { openingStock: 10, lowStockAt: 3 });
    expect([low(p, 6), low(p, 7), low(p, 8), low(p, 20)]).toEqual([false, true, true, true]);
  });

  it("is never low without a level, or when stock is not tracked", () => {
    expect(low(product("a", { openingStock: 0 }))).toBe(false);
    expect(low(product("b", { trackStock: false, lowStockAt: 5 }))).toBe(false);
  });

  it("a level of 0 warns only when it runs out", () => {
    const p = product("c", { openingStock: 2, lowStockAt: 0 });
    expect([low(p, 1), low(p, 2)]).toEqual([false, true]);
  });
});
