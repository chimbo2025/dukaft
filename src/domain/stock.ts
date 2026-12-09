/**
 * Stock on hand (docs/10-products.md): the opening stock, plus what stock
 * purchases brought in, minus what sales took out, plus the differences found by stock counts; voided records are left
 * out. Worked out from records, never stored, and it can go below zero.
 * The server's ledger/stock.py gives the same figure.
 */
import type { LedgerRecord, Product } from "./records";

/** Stock on hand for every product that tracks it, by product id. */
export function stockLevels(
  products: readonly Product[],
  records: readonly LedgerRecord[],
): Map<string, number> {
  const moved = new Map<string, number>();
  for (const r of records) {
    if (r.voidedAt !== undefined) continue;
    if (r.type === "sale" && r.productId !== undefined) {
      moved.set(r.productId, (moved.get(r.productId) ?? 0) - (r.quantity ?? 0));
    } else if (r.type === "expense" && r.category === "stock" && r.productId !== undefined) {
      moved.set(r.productId, (moved.get(r.productId) ?? 0) + (r.quantity ?? 0));
    } else if (r.type === "stockCount") {
      moved.set(r.productId, (moved.get(r.productId) ?? 0) + r.difference);
    }
  }
  const levels = new Map<string, number>();
  for (const p of products) {
    if (p.trackStock) levels.set(p.id, p.openingStock + (moved.get(p.id) ?? 0));
  }
  return levels;
}

/** True when the product has a warning level and its stock is at or below it. */
export function isLowStock(product: Product, levels: ReadonlyMap<string, number>): boolean {
  const stock = levels.get(product.id);
  return product.lowStockAt !== undefined && stock !== undefined && stock <= product.lowStockAt;
}
