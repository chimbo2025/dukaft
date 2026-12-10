/**
 * Backup files: the whole ledger as JSON, to keep somewhere safe or move to
 * a new phone. Restoring checks the file thoroughly before anything is
 * replaced.
 */
import { z } from "zod";
import { isIsoDate } from "@/domain/dates";
import { MARGIN_MAX, MARGIN_MIN } from "@/domain/ledger";
import type { Customer, LedgerRecord, Product, Shop, Supplier } from "@/domain/records";
import type { Result } from "./ledger-service";
import type { LedgerData } from "./store";

export const BACKUP_FORMAT = "dukaft-backup";
export const BACKUP_VERSION = 1;

const id = z.string().min(1).max(100);
const date = z.string().refine(isIsoDate);
const timestamp = z.string().refine((s) => !Number.isNaN(Date.parse(s)));
const amount = z.number().int().min(0).max(100_000_000);
const method = z.enum(["cash", "mobile"]);
const text = z.string().max(500);

const base = {
  id,
  shopId: id,
  businessDate: date,
  createdAt: timestamp,
  voidedAt: timestamp.optional(),
  voidReason: text.optional(),
  replacesId: id.optional(),
};

const recordSchema = z.union([
  z.object({
    ...base,
    type: z.literal("sale"),
    description: text,
    total: amount,
    paidCash: amount,
    paidMobile: amount,
    customerId: id.optional(),
    productId: id.optional(),
    quantity: z.number().int().optional(),
  }),
  z.object({ ...base, type: z.literal("openingDebt"), customerId: id, amount }),
  z.object({ ...base, type: z.literal("repayment"), customerId: id, amount, method }),
  z.object({
    ...base,
    type: z.literal("expense"),
    description: text,
    amount,
    method,
    category: z.enum(["running", "stock"]),
    productId: id.optional(),
    quantity: z.number().int().optional(),
    supplierId: id.optional(),
    owed: z.number().int().min(0).optional(),
  }),
  z.object({ ...base, type: z.literal("supplierPayment"), supplierId: id, amount, method }),
  z.object({
    ...base,
    type: z.literal("withdrawal"),
    description: text,
    amount,
    form: z.literal("money"),
    method,
  }),
  z.object({
    ...base,
    type: z.literal("withdrawal"),
    description: text,
    amount,
    form: z.literal("goods"),
  }),
  z.object({ ...base, type: z.literal("transfer"), amount, from: method, to: method }),
  z.object({
    ...base,
    type: z.literal("stockCount"),
    productId: id,
    counted: z.number().int().min(0),
    difference: z.number().int(),
  }),
  z.object({
    ...base,
    type: z.literal("dayClosing"),
    expectedCash: z.number().int(),
    countedCash: amount,
    note: text.optional(),
  }),
]);

const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  exportedAt: timestamp,
  shop: z.object({
    id,
    name: text.min(1),
    location: text,
    openingCash: amount,
    openingDate: date,
    createdAt: timestamp,
    demo: z.boolean().optional(),
    margin: z.number().int().min(MARGIN_MIN).max(MARGIN_MAX).optional(),
  }),
  customers: z.array(
    z.object({ id, shopId: id, name: text.min(1), phone: text.optional(), createdAt: timestamp }),
  ),
  // Added with products (docs/10-products.md); backups made before have none.
  products: z
    .array(
      z.object({
        id,
        shopId: id,
        name: text.min(1),
        price: amount.optional(),
        cost: amount.optional(),
        trackStock: z.boolean(),
        openingStock: z.number().int().min(0),
        lowStockAt: z.number().int().min(0).optional(),
        unit: z.string().max(20).optional(),
        barcode: z
          .string()
          .regex(/^[A-Za-z0-9]{4,64}$/)
          .optional(),
        archivedAt: timestamp.optional(),
        createdAt: timestamp,
      }),
    )
    .default([]),
  // Added with suppliers (docs/12-units-and-suppliers.md); backups made before have none.
  suppliers: z
    .array(
      z.object({ id, shopId: id, name: text.min(1), phone: text.optional(), createdAt: timestamp }),
    )
    .default([]),
  records: z.array(recordSchema),
});

export type BackupFile = z.infer<typeof backupSchema>;

export function createBackup(data: LedgerData, now: Date = new Date()): BackupFile {
  if (!data.shop) throw new Error("Nothing to back up");
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    shop: data.shop,
    customers: data.customers,
    products: data.products,
    suppliers: data.suppliers,
    records: data.records,
  };
}

/** e.g. `dukaledger-duka-la-mama-fatma-2026-12-07.json`. */
export function backupFileName(shopName: string, today: string): string {
  const slug = shopName
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `dukaledger-${slug || "duka"}-${today}.json`;
}

export type RestoredBackup = LedgerData & { exportedAt: string };

/** Reads a backup file. Rejects anything that is not a complete, consistent dukaLedger backup. */
export function parseBackup(text: string): Result<RestoredBackup, "invalid"> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "invalid" };
  }
  const parsed = backupSchema.safeParse(json);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const b = parsed.data;

  // Everything must belong to the backed-up shop and refer to things that exist.
  const shopId = b.shop.id;
  const customerIds = new Set(b.customers.map((c) => c.id));
  const recordIds = new Set(b.records.map((r) => r.id));
  const productIds = new Set(b.products.map((p) => p.id));
  const supplierIds = new Set(b.suppliers.map((s) => s.id));
  const consistent =
    customerIds.size === b.customers.length &&
    new Set(b.products.map((p) => p.id)).size === b.products.length &&
    b.products.every((p) => p.shopId === shopId) &&
    new Set(b.suppliers.map((s) => s.id)).size === b.suppliers.length &&
    b.suppliers.every((s) => s.shopId === shopId) &&
    recordIds.size === b.records.length &&
    b.customers.every((c) => c.shopId === shopId) &&
    b.records.every(
      (r) =>
        r.shopId === shopId &&
        (r.replacesId === undefined || recordIds.has(r.replacesId)) &&
        (!("customerId" in r) || r.customerId === undefined || customerIds.has(r.customerId)) &&
        (!("productId" in r) || r.productId === undefined || productIds.has(r.productId)) &&
        (!("supplierId" in r) || r.supplierId === undefined || supplierIds.has(r.supplierId)),
    );
  if (!consistent) return { ok: false, error: "invalid" };

  return {
    ok: true,
    value: {
      exportedAt: b.exportedAt,
      // Zod types optional fields as `T | undefined`; it omits absent keys, so these match.
      shop: b.shop as Shop,
      customers: b.customers as Customer[],
      products: b.products as Product[],
      suppliers: b.suppliers as Supplier[],
      records: b.records as LedgerRecord[],
    },
  };
}

const LAST_BACKUP_KEY = "dukaft-last-backup";

/** When this phone last made a backup, as an ISO timestamp. */
export function lastBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

export function markBackedUp(now: Date = new Date()) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, now.toISOString());
  } catch {
    // Not critical: only used for reminders.
  }
}
