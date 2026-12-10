/**
 * The ledger as the app uses it: holds the shop's data in memory, validates
 * every change, saves it to the store, then tells subscribers. Screens use
 * it through src/store/ledger.tsx. Nothing here depends on React.
 */
import { businessDate } from "@/domain/dates";
import { isMargin } from "@/domain/ledger";
import { parseAmount } from "@/domain/money";
import {
  createId,
  isActive,
  voidRecord,
  type Customer,
  type LedgerRecord,
  type NewRecord,
  type Product,
  type Supplier,
  type Shop,
  type VoidError,
} from "@/domain/records";
import {
  checkProduct,
  findByBarcode,
  type ProductError,
  type ProductInput,
} from "@/domain/products";
import { stockLevels } from "@/domain/stock";
import { validateRecord, type RecordError } from "@/domain/validation";
import { emptyData, type LedgerData, type LedgerStore } from "./store";

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export type ShopInput = { name: string; location: string; openingCash: string };
export type ShopError = "name_required" | "opening_cash_invalid" | "margin_invalid";

export type CustomerInput = { name: string; phone: string };
export type CustomerError = "name_required" | "phone_invalid" | "duplicate_name" | "not_found";

export type VoidResultError = VoidError | "not_found";

/** Digits only, 9 to 15 of them; spaces, dashes and a leading + are allowed. */
export function normalisePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^\+?[\d\s-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/[\s-]/g, "");
  const count = digits.replace("+", "").length;
  return count >= 9 && count <= 15 ? digits : null;
}

export function createLedger(store: LedgerStore, clock: () => Date = () => new Date()) {
  let data: LedgerData = emptyData();
  const listeners = new Set<() => void>();

  const set = (next: LedgerData) => {
    data = next;
    for (const listener of listeners) listener();
  };
  const today = () => businessDate(clock());
  const now = () => clock().toISOString();

  function requireShop(): Shop {
    if (!data.shop) throw new Error("No shop set up");
    return data.shop;
  }

  function checkCustomer(input: CustomerInput, exceptId?: string) {
    return checkNamePhone(input, data.customers, exceptId);
  }

  /** A name and an optional phone, for customers and suppliers alike. */
  function checkNamePhone(
    input: CustomerInput,
    others: readonly { id: string; name: string }[],
    exceptId?: string,
  ): Result<{ name: string; phone?: string }, CustomerError> {
    const name = input.name.trim().replace(/\s+/g, " ");
    if (!name) return { ok: false, error: "name_required" };
    const taken = others.some(
      (c) => c.id !== exceptId && c.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    if (taken) return { ok: false, error: "duplicate_name" };
    if (!input.phone.trim()) return { ok: true, value: { name } };
    const phone = normalisePhone(input.phone);
    if (!phone) return { ok: false, error: "phone_invalid" };
    return { ok: true, value: { name, phone } };
  }

  /** The record as saved: id, shop and time added; a count also gets its difference. */
  function complete(
    draft: NewRecord,
    records: readonly LedgerRecord[] = data.records,
  ): LedgerRecord {
    const record = {
      ...draft,
      id: createId(),
      shopId: requireShop().id,
      createdAt: now(),
    } as LedgerRecord;
    if (record.type === "stockCount") {
      const onHand = stockLevels(data.products, records).get(record.productId) ?? 0;
      record.difference = record.counted - onHand;
    }
    return record;
  }

  function context() {
    return {
      records: data.records,
      customerIds: new Set(data.customers.map((c) => c.id)),
      productIds: new Set(data.products.map((p) => p.id)),
      supplierIds: new Set(data.suppliers.map((s) => s.id)),
      trackedProductIds: new Set(data.products.filter((p) => p.trackStock).map((p) => p.id)),
      today: today(),
    };
  }

  const replaceRecords = (changed: LedgerRecord[]) => {
    const byId = new Map(data.records.map((r) => [r.id, r]));
    for (const r of changed) byId.set(r.id, r);
    return [...byId.values()];
  };

  return {
    getData: () => data,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    today,

    async load() {
      set(await store.load());
    },

    async createShop(input: ShopInput, demo = false): Promise<Result<Shop, ShopError>> {
      const name = input.name.trim();
      if (!name) return { ok: false, error: "name_required" };
      const raw = input.openingCash.trim();
      const cash = raw === "0" || raw === "" ? { ok: true as const, value: 0 } : parseAmount(raw);
      if (!cash.ok) return { ok: false, error: "opening_cash_invalid" };
      const shop: Shop = {
        id: createId(),
        name,
        location: input.location.trim(),
        openingCash: cash.value,
        openingDate: today(),
        createdAt: now(),
        ...(demo ? { demo: true } : {}),
      };
      await store.saveShop(shop);
      set({ ...data, shop });
      return { ok: true, value: shop };
    },

    /** `margin`: a number sets it, null clears it, left out keeps it. */
    async updateShop(input: {
      name: string;
      location: string;
      margin?: number | null;
    }): Promise<Result<Shop, ShopError>> {
      const name = input.name.trim();
      if (!name) return { ok: false, error: "name_required" };
      if (input.margin != null && !isMargin(input.margin)) {
        return { ok: false, error: "margin_invalid" };
      }
      const { margin: _old, ...rest } = requireShop();
      const margin = input.margin === undefined ? _old : (input.margin ?? undefined);
      const shop: Shop = {
        ...rest,
        name,
        location: input.location.trim(),
        ...(margin !== undefined ? { margin } : {}),
      };
      await store.saveShop(shop);
      set({ ...data, shop });
      return { ok: true, value: shop };
    },

    async addCustomer(input: CustomerInput): Promise<Result<Customer, CustomerError>> {
      const checked = checkCustomer(input);
      if (!checked.ok) return checked;
      const customer: Customer = {
        id: createId(),
        shopId: requireShop().id,
        ...checked.value,
        createdAt: now(),
      };
      await store.saveCustomer(customer);
      set({ ...data, customers: [...data.customers, customer] });
      return { ok: true, value: customer };
    },

    async updateCustomer(
      id: string,
      input: CustomerInput,
    ): Promise<Result<Customer, CustomerError>> {
      const existing = data.customers.find((c) => c.id === id);
      if (!existing) return { ok: false, error: "not_found" };
      const checked = checkCustomer(input, id);
      if (!checked.ok) return checked;
      const { phone: _old, ...rest } = existing;
      const customer: Customer = { ...rest, ...checked.value };
      await store.saveCustomer(customer);
      set({ ...data, customers: data.customers.map((c) => (c.id === id ? customer : c)) });
      return { ok: true, value: customer };
    },

    async addSupplier(input: CustomerInput): Promise<Result<Supplier, CustomerError>> {
      const checked = checkNamePhone(input, data.suppliers);
      if (!checked.ok) return checked;
      const supplier: Supplier = {
        id: createId(),
        shopId: requireShop().id,
        ...checked.value,
        createdAt: now(),
      };
      await store.saveSupplier(supplier);
      set({ ...data, suppliers: [...data.suppliers, supplier] });
      return { ok: true, value: supplier };
    },

    async updateSupplier(
      id: string,
      input: CustomerInput,
    ): Promise<Result<Supplier, CustomerError>> {
      const existing = data.suppliers.find((s) => s.id === id);
      if (!existing) return { ok: false, error: "not_found" };
      const checked = checkNamePhone(input, data.suppliers, id);
      if (!checked.ok) return checked;
      const { phone: _old, ...rest } = existing;
      const supplier: Supplier = { ...rest, ...checked.value };
      await store.saveSupplier(supplier);
      set({ ...data, suppliers: data.suppliers.map((s) => (s.id === id ? supplier : s)) });
      return { ok: true, value: supplier };
    },

    async addProduct(input: ProductInput): Promise<Result<Product, ProductError[]>> {
      const checked = checkProduct(input);
      if (!checked.ok) return checked;
      if (checked.value.barcode && findByBarcode(data.products, checked.value.barcode)) {
        return { ok: false, error: ["barcode_taken"] };
      }
      const product: Product = {
        id: createId(),
        shopId: requireShop().id,
        ...checked.value,
        createdAt: now(),
      };
      await store.saveProduct(product);
      set({ ...data, products: [...data.products, product] });
      return { ok: true, value: product };
    },

    async updateProduct(id: string, input: ProductInput): Promise<Result<Product, ProductError[]>> {
      const existing = data.products.find((p) => p.id === id);
      if (!existing) return { ok: false, error: ["not_found"] };
      // A form that does not show the barcode (input.barcode undefined) keeps it.
      const checked = checkProduct({ ...input, barcode: input.barcode ?? existing.barcode ?? "" });
      if (!checked.ok) return checked;
      const holder = checked.value.barcode
        ? findByBarcode(data.products, checked.value.barcode)
        : undefined;
      if (holder && holder.id !== id) return { ok: false, error: ["barcode_taken"] };
      // Price and cost left empty are cleared; archiving is not changed here.
      const product: Product = {
        id: existing.id,
        shopId: existing.shopId,
        ...checked.value,
        ...(existing.archivedAt ? { archivedAt: existing.archivedAt } : {}),
        createdAt: existing.createdAt,
      };
      await store.saveProduct(product);
      set({ ...data, products: data.products.map((p) => (p.id === id ? product : p)) });
      return { ok: true, value: product };
    },

    /** Hides a product from pickers, or shows it again. Its history stays. */
    async setProductArchived(id: string, archived: boolean): Promise<Result<Product, "not_found">> {
      const existing = data.products.find((p) => p.id === id);
      if (!existing) return { ok: false, error: "not_found" };
      const { archivedAt: _was, ...rest } = existing;
      const product: Product = archived ? { ...rest, archivedAt: now() } : rest;
      await store.saveProduct(product);
      set({ ...data, products: data.products.map((p) => (p.id === id ? product : p)) });
      return { ok: true, value: product };
    },

    async addRecord(draft: NewRecord): Promise<Result<LedgerRecord, RecordError[]>> {
      const record = complete(draft);
      const errors = validateRecord(record, context());
      if (errors.length) return { ok: false, error: errors };
      await store.saveRecords([record]);
      set({ ...data, records: [...data.records, record] });
      return { ok: true, value: record };
    },

    async voidRecord(id: string, reason: string): Promise<Result<LedgerRecord, VoidResultError>> {
      const original = data.records.find((r) => r.id === id);
      if (!original) return { ok: false, error: "not_found" };
      const result = voidRecord(original, reason, clock());
      if (!result.ok) return result;
      await store.saveRecords([result.value]);
      set({ ...data, records: replaceRecords([result.value]) });
      return result;
    },

    /** Voids the original and saves its replacement in one step. */
    async correctRecord(
      id: string,
      draft: NewRecord,
      reason: string,
    ): Promise<Result<LedgerRecord, RecordError[] | VoidResultError>> {
      const original = data.records.find((r) => r.id === id);
      if (!original) return { ok: false, error: "not_found" };
      if (!isActive(original)) return { ok: false, error: "already_voided" };
      const voided = voidRecord(original, reason, clock());
      if (!voided.ok) return voided;
      // A corrected count is compared with the stock as it is once the wrong one is voided.
      const replacement = complete(
        { ...draft, replacesId: id } as NewRecord,
        replaceRecords([voided.value]),
      );
      const errors = validateRecord(replacement, {
        ...context(),
        records: replaceRecords([voided.value]),
      });
      if (errors.length) return { ok: false, error: errors };
      await store.saveRecords([voided.value, replacement]);
      set({ ...data, records: [...replaceRecords([voided.value]), replacement] });
      return { ok: true, value: replacement };
    },

    async replaceAll(next: LedgerData) {
      await store.replaceAll(next);
      set(structuredClone(next));
    },

    /**
     * Saves what the server sent, without checking it again: the server
     * already did. A record voided on this phone stays voided even if the
     * server's copy is not (yet): a void on any device wins.
     */
    async applyServerChanges(changes: {
      shop?: Shop;
      customers: Customer[];
      products?: Product[];
      suppliers?: Supplier[];
      records: LedgerRecord[];
    }) {
      const local = new Map(data.records.map((r) => [r.id, r]));
      const records = changes.records.filter((r) => {
        const mine = local.get(r.id);
        return !(mine && !isActive(mine) && isActive(r));
      });
      if (changes.shop) await store.saveShop(changes.shop);
      for (const c of changes.customers) await store.saveCustomer(c);
      for (const p of changes.products ?? []) await store.saveProduct(p);
      for (const s of changes.suppliers ?? []) await store.saveSupplier(s);
      if (records.length) await store.saveRecords(records);
      const customers = new Map(data.customers.map((c) => [c.id, c]));
      for (const c of changes.customers) customers.set(c.id, c);
      const products = new Map(data.products.map((p) => [p.id, p]));
      for (const p of changes.products ?? []) products.set(p.id, p);
      const suppliers = new Map(data.suppliers.map((s) => [s.id, s]));
      for (const s of changes.suppliers ?? []) suppliers.set(s.id, s);
      set({
        shop: changes.shop ?? data.shop,
        customers: [...customers.values()],
        products: [...products.values()],
        suppliers: [...suppliers.values()],
        records: replaceRecords(records),
      });
    },

    /** Puts the shop and everything in it under another shop id (linking to the server). */
    async moveToShop(shop: Shop) {
      const next: LedgerData = {
        shop,
        customers: data.customers.map((c) => ({ ...c, shopId: shop.id })),
        products: data.products.map((p) => ({ ...p, shopId: shop.id })),
        suppliers: data.suppliers.map((s) => ({ ...s, shopId: shop.id })),
        records: data.records.map((r) => ({ ...r, shopId: shop.id })),
      };
      await store.replaceAll(next);
      set(next);
    },
  };
}

export type Ledger = ReturnType<typeof createLedger>;
