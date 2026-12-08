import { describe, expect, it } from "vitest";
import { formatTsh, MAX_AMOUNT, parseAmount } from "./money";

describe("parseAmount", () => {
  it.each([
    ["6400", 6400],
    ["12,500", 12500],
    [" 1 000 ", 1000],
    [String(MAX_AMOUNT), MAX_AMOUNT],
  ])("reads %j as %d", (input, value) => {
    expect(parseAmount(input)).toEqual({ ok: true, value });
  });

  it.each([
    ["", "required"],
    ["   ", "required"],
    ["abc", "invalid"],
    ["-500", "invalid"],
    ["6400.50", "invalid"],
    ["1e5", "invalid"],
    ["0", "zero"],
    ["000", "zero"],
    [String(MAX_AMOUNT + 1), "too_large"],
    ["99999999999999999999", "too_large"],
  ])("rejects %j as %s", (input, error) => {
    expect(parseAmount(input)).toEqual({ ok: false, error });
  });
});

describe("formatTsh", () => {
  it("formats whole shillings with commas", () => {
    expect(formatTsh(12500)).toBe("TSh 12,500");
    expect(formatTsh(0)).toBe("TSh 0");
  });
});
