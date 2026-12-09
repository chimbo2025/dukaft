import { describe, expect, it } from "vitest";
import { checkProduct, type ProductInput } from "./products";

const input = (changes: Partial<ProductInput> = {}): ProductInput => ({
  name: "Sukari",
  price: "",
  cost: "",
  trackStock: false,
  openingStock: "",
  ...changes,
});

describe("checkProduct", () => {
  it("needs only a name; the rest is optional", () => {
    expect(checkProduct(input())).toEqual({
      ok: true,
      value: { name: "Sukari", trackStock: false, openingStock: 0 },
    });
  });

  it("reads prices with separators and tidies the name", () => {
    expect(
      checkProduct(
        input({ name: "  Sukari   nyeupe ", price: "3,000", cost: "2 500", openingStock: "1,200" }),
      ),
    ).toEqual({
      ok: true,
      value: {
        name: "Sukari nyeupe",
        price: 3000,
        cost: 2500,
        trackStock: false,
        openingStock: 1200,
      },
    });
  });

  it("reports every problem at once", () => {
    expect(checkProduct(input({ name: " ", price: "0", cost: "abc", openingStock: "-4" }))).toEqual(
      {
        ok: false,
        error: ["name_required", "price_invalid", "cost_invalid", "opening_stock_invalid"],
      },
    );
  });

  it("refuses fractions and counts that are too large", () => {
    expect(checkProduct(input({ price: "2.5" }))).toMatchObject({
      ok: false,
      error: ["price_invalid"],
    });
    expect(checkProduct(input({ openingStock: "1.5" }))).toMatchObject({
      ok: false,
      error: ["opening_stock_invalid"],
    });
    expect(checkProduct(input({ openingStock: "1000001" }))).toMatchObject({ ok: false });
    expect(checkProduct(input({ openingStock: "1000000" })).ok).toBe(true);
  });

  it("reads an optional low-stock level", () => {
    const base = { name: "Sukari", price: "", cost: "", trackStock: true, openingStock: "10" };
    expect(checkProduct({ ...base, lowStockAt: "3" })).toMatchObject({
      ok: true,
      value: { lowStockAt: 3 },
    });
    expect(checkProduct({ ...base, lowStockAt: "0" })).toMatchObject({
      ok: true,
      value: { lowStockAt: 0 },
    });
    const none = checkProduct({ ...base, lowStockAt: "" });
    expect(none.ok && "lowStockAt" in none.value).toBe(false);
    for (const bad of ["-1", "1.5", "abc", "1000001"]) {
      expect(checkProduct({ ...base, lowStockAt: bad })).toEqual({
        ok: false,
        error: ["low_stock_invalid"],
      });
    }
  });

  it("reads an optional unit, trimmed, up to 20 characters", () => {
    const base = { name: "Sukari", price: "", cost: "", trackStock: false, openingStock: "" };
    expect(checkProduct({ ...base, unit: "  kilo " })).toMatchObject({
      ok: true,
      value: { unit: "kilo" },
    });
    const none = checkProduct({ ...base, unit: " " });
    expect(none.ok && "unit" in none.value).toBe(false);
    expect(checkProduct({ ...base, unit: "x".repeat(21) })).toEqual({
      ok: false,
      error: ["unit_invalid"],
    });
  });
});
