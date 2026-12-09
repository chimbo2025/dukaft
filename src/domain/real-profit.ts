/**
 * Real profit for the sales that name a product with a cost
 * (docs/11-stock-follow-ups.md): `total − cost × quantity` for each, using the
 * product's cost now. Other sales are counted as left out, so the screens can
 * say how much of the sales this figure covers. The server's
 * `real_profit` in ledger/rules.py works it out the same way.
 */
import type { LedgerRecord, Product } from "./records";

export type RealProfit = {
  /** Sum of `total − cost × quantity`; may be negative. */
  profit: number;
  /** Sales counted: they name a product that has a cost. */
  counted: number;
  /** Sales left out: no product, or a product with no cost. */
  leftOut: number;
  /** What the counted sales brought in. */
  soldTotal: number;
};

/** `records` are the ones in the range to look at; voided sales do not count. */
export function realProfit(
  records: readonly LedgerRecord[],
  products: readonly Product[],
): RealProfit {
  const cost = new Map(products.map((p) => [p.id, p.cost]));
  const result: RealProfit = { profit: 0, counted: 0, leftOut: 0, soldTotal: 0 };
  for (const r of records) {
    if (r.type !== "sale" || r.voidedAt !== undefined) continue;
    const unit = r.productId === undefined ? undefined : cost.get(r.productId);
    if (unit === undefined || r.quantity === undefined) {
      result.leftOut += 1;
      continue;
    }
    result.profit += r.total - unit * r.quantity;
    result.soldTotal += r.total;
    result.counted += 1;
  }
  return result;
}
