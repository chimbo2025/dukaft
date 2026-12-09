import type { Customer, LedgerRecord, Product, Shop, Supplier } from "@/domain/records";

/** Everything the app keeps for one shop. */
export type LedgerData = {
  shop: Shop | null;
  customers: Customer[];
  products: Product[];
  suppliers: Supplier[];
  records: LedgerRecord[];
};

/**
 * Where ledger data lives. The phone uses IndexedDB (indexeddb.ts); tests
 * use the in-memory store below. Screens never call this directly: they go
 * through the ledger provider in src/store/ledger.tsx.
 */
export interface LedgerStore {
  load(): Promise<LedgerData>;
  saveShop(shop: Shop): Promise<void>;
  saveCustomer(customer: Customer): Promise<void>;
  saveProduct(product: Product): Promise<void>;
  saveSupplier(supplier: Supplier): Promise<void>;
  /** Saves new records and updated (voided) ones together: all or nothing. */
  saveRecords(records: LedgerRecord[]): Promise<void>;
  /** Replaces everything, for restoring a backup or clearing the demo. */
  replaceAll(data: LedgerData): Promise<void>;
}

export function createMemoryStore(initial: LedgerData = emptyData()): LedgerStore {
  let data = structuredClone(initial);
  const upsert = <T extends { id: string }>(list: T[], item: T) => {
    const i = list.findIndex((x) => x.id === item.id);
    if (i >= 0) list[i] = item;
    else list.push(item);
  };
  return {
    async load() {
      return structuredClone(data);
    },
    async saveShop(shop) {
      data.shop = structuredClone(shop);
    },
    async saveCustomer(customer) {
      upsert(data.customers, structuredClone(customer));
    },
    async saveProduct(product) {
      upsert(data.products, structuredClone(product));
    },
    async saveSupplier(supplier) {
      upsert(data.suppliers, structuredClone(supplier));
    },
    async saveRecords(records) {
      for (const r of records) upsert(data.records, structuredClone(r));
    },
    async replaceAll(next) {
      data = structuredClone(next);
    },
  };
}

export function emptyData(): LedgerData {
  return { shop: null, customers: [], products: [], suppliers: [], records: [] };
}
