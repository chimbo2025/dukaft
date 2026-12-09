import { describe, expect, it } from "vitest";
import type { Product } from "./records";
import { voidRecord } from "./records";
import { stockLevels } from "./stock";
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
