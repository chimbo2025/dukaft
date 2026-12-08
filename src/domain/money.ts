/**
 * Money is a whole number of Tanzanian shillings. Never use fractions or
 * floating-point results for stored amounts.
 */

/** Largest single amount accepted, to catch typing mistakes such as extra zeros. */
export const MAX_AMOUNT = 100_000_000;

export function formatTsh(amount: number): string {
  return `TSh ${Math.round(amount).toLocaleString("en-US")}`;
}

export type AmountError = "required" | "invalid" | "zero" | "too_large";

export type AmountResult = { ok: true; value: number } | { ok: false; error: AmountError };

/**
 * Reads an amount typed by the user. Spaces and commas between digits are
 * allowed; decimals, signs and other characters are not.
 */
export function parseAmount(input: string): AmountResult {
  const cleaned = input.replace(/[\s,]/g, "");
  if (!cleaned) return { ok: false, error: "required" };
  if (!/^\d+$/.test(cleaned)) return { ok: false, error: "invalid" };
  const value = Number(cleaned);
  if (value === 0) return { ok: false, error: "zero" };
  if (!Number.isSafeInteger(value) || value > MAX_AMOUNT) return { ok: false, error: "too_large" };
  return { ok: true, value };
}
