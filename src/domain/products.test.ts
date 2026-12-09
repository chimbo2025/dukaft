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
});
