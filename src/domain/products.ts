/** Reading and checking a product as a form gives it (docs/10-products.md). */
import { parseAmount } from "./money";

export const MAX_STOCK = 1_000_000;
export const MAX_UNIT = 20;
const BARCODE = /^[A-Za-z0-9]{4,64}$/;

/** Units offered as taps in the product form (docs/12-units-and-suppliers.md). */
export const COMMON_UNITS = ["kilo", "pakiti", "lita", "kipande", "dazeni", "katoni"] as const;

/** What the product form holds: text as typed. Empty price or cost means "not set". */
export type ProductInput = {
  name: string;
  price: string;
  cost: string;
  trackStock: boolean;
  openingStock: string;
  /** Empty means no warning. */
  lowStockAt?: string;
  /** Empty means no unit. */
  unit?: string;
  /** Empty means no barcode (docs/13-barcodes.md). */
  barcode?: string;
};

export type ProductError =
  | "name_required"
  | "price_invalid"
  | "cost_invalid"
  | "opening_stock_invalid"
  | "low_stock_invalid"
  | "unit_invalid"
  | "barcode_invalid"
  | "barcode_taken"
  | "not_found";

export type CheckedProduct = {
  name: string;
  price?: number;
  cost?: number;
  trackStock: boolean;
  openingStock: number;
  lowStockAt?: number;
  unit?: string;
  barcode?: string;
};

function optionalAmount(text: string): { ok: true; value?: number } | { ok: false } {
  if (!text.trim()) return { ok: true };
  const result = parseAmount(text);
  return result.ok ? { ok: true, value: result.value } : { ok: false };
}

/** The product's fields, or every problem at once. Stock counts are whole numbers from 0. */
export function checkProduct(
  input: ProductInput,
): { ok: true; value: CheckedProduct } | { ok: false; error: ProductError[] } {
  const errors: ProductError[] = [];
  const name = input.name.trim().replace(/\s+/g, " ");
  if (!name) errors.push("name_required");
  const price = optionalAmount(input.price);
  if (!price.ok) errors.push("price_invalid");
  const cost = optionalAmount(input.cost);
  if (!cost.ok) errors.push("cost_invalid");
  const stockText = input.openingStock.replace(/[\s,]/g, "");
  const stock = stockText === "" ? 0 : /^\d+$/.test(stockText) ? Number(stockText) : NaN;
  if (!Number.isSafeInteger(stock) || stock > MAX_STOCK) errors.push("opening_stock_invalid");
  const lowText = (input.lowStockAt ?? "").replace(/[\s,]/g, "");
  const low = lowText === "" ? undefined : /^\d+$/.test(lowText) ? Number(lowText) : NaN;
  if (low !== undefined && (!Number.isSafeInteger(low) || low > MAX_STOCK)) {
    errors.push("low_stock_invalid");
  }
  const unit = (input.unit ?? "").trim().replace(/\s+/g, " ");
  if (unit.length > MAX_UNIT) errors.push("unit_invalid");
  const barcode = (input.barcode ?? "").trim();
  if (barcode && !BARCODE.test(barcode)) errors.push("barcode_invalid");
  if (errors.length || !price.ok || !cost.ok) return { ok: false, error: errors };
  return {
    ok: true,
    value: {
      name,
      ...(price.value !== undefined ? { price: price.value } : {}),
      ...(cost.value !== undefined ? { cost: cost.value } : {}),
      trackStock: input.trackStock,
      openingStock: stock,
      ...(low !== undefined ? { lowStockAt: low } : {}),
      ...(unit ? { unit } : {}),
      ...(barcode ? { barcode } : {}),
    },
  };
}

/** The quantity typed in a form: a whole number of 1 or more, or null. */
export function readQuantity(text: string): number | null {
  const n = Number(text);
  return /^\d+$/.test(text) && n >= 1 ? n : null;
}

/** The code as typed or scanned: trimmed, or null when it cannot be a code. */
export function cleanBarcode(text: string): string | null {
  const code = text.trim();
  return BARCODE.test(code) ? code : null;
}

/** The active product with this code, if any (docs/13-barcodes.md). */
export function findByBarcode<P extends { barcode?: string; archivedAt?: string }>(
  products: P[],
  text: string,
): P | undefined {
  const code = cleanBarcode(text);
  return code ? products.find((p) => p.barcode === code && !p.archivedAt) : undefined;
}
