/**
 * Ledger storage on the phone, in IndexedDB. Uses the browser API directly
 * to avoid a dependency. Each write is one transaction, so a crash never
 * leaves half a correction saved.
 */
import type { Customer, LedgerRecord, Product, Shop, Supplier } from "@/domain/records";
import type { LedgerData, LedgerStore } from "./store";

const DB_NAME = "dukaft";
const DB_VERSION = 3;
const SHOP = "shop";
const CUSTOMERS = "customers";
const RECORDS = "records";
const PRODUCTS = "products";
const SUPPLIERS = "suppliers";

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      // Version 1: shop, customers, records. Version 2 adds products, version 3 suppliers.
      // Later versions add migrations here, never drop data.
      if (!db.objectStoreNames.contains(SHOP)) db.createObjectStore(SHOP, { keyPath: "id" });
      if (!db.objectStoreNames.contains(CUSTOMERS)) {
        db.createObjectStore(CUSTOMERS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(RECORDS)) {
        const records = db.createObjectStore(RECORDS, { keyPath: "id" });
        records.createIndex("businessDate", "businessDate");
      }
      if (!db.objectStoreNames.contains(PRODUCTS)) {
        db.createObjectStore(PRODUCTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SUPPLIERS)) {
        db.createObjectStore(SUPPLIERS, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Database blocked by another tab"));
  });
}

export function createIndexedDbStore(): LedgerStore {
  let dbPromise: Promise<IDBDatabase> | undefined;
  const db = () => (dbPromise ??= open());

  async function write(stores: string[], fn: (tx: IDBTransaction) => void) {
    const tx = (await db()).transaction(stores, "readwrite");
    fn(tx);
    await done(tx);
  }

  return {
    async load() {
      const tx = (await db()).transaction(
        [SHOP, CUSTOMERS, PRODUCTS, SUPPLIERS, RECORDS],
        "readonly",
      );
      const [shops, customers, products, suppliers, records] = await Promise.all([
        promisify(tx.objectStore(SHOP).getAll() as IDBRequest<Shop[]>),
        promisify(tx.objectStore(CUSTOMERS).getAll() as IDBRequest<Customer[]>),
        promisify(tx.objectStore(PRODUCTS).getAll() as IDBRequest<Product[]>),
        promisify(tx.objectStore(SUPPLIERS).getAll() as IDBRequest<Supplier[]>),
        promisify(tx.objectStore(RECORDS).getAll() as IDBRequest<LedgerRecord[]>),
      ]);
      return { shop: shops[0] ?? null, customers, products, suppliers, records };
    },
    saveShop: (shop) => write([SHOP], (tx) => tx.objectStore(SHOP).put(shop)),
    saveCustomer: (customer) => write([CUSTOMERS], (tx) => tx.objectStore(CUSTOMERS).put(customer)),
    saveProduct: (product) => write([PRODUCTS], (tx) => tx.objectStore(PRODUCTS).put(product)),
    saveSupplier: (supplier) => write([SUPPLIERS], (tx) => tx.objectStore(SUPPLIERS).put(supplier)),
    saveRecords: (records) =>
      write([RECORDS], (tx) => {
        const store = tx.objectStore(RECORDS);
        for (const r of records) store.put(r);
      }),
    replaceAll: (data: LedgerData) =>
      write([SHOP, CUSTOMERS, PRODUCTS, SUPPLIERS, RECORDS], (tx) => {
        for (const name of [SHOP, CUSTOMERS, PRODUCTS, SUPPLIERS, RECORDS])
          tx.objectStore(name).clear();
        if (data.shop) tx.objectStore(SHOP).put(data.shop);
        for (const c of data.customers) tx.objectStore(CUSTOMERS).put(c);
        for (const p of data.products) tx.objectStore(PRODUCTS).put(p);
        for (const s of data.suppliers) tx.objectStore(SUPPLIERS).put(s);
        for (const r of data.records) tx.objectStore(RECORDS).put(r);
      }),
  };
}

/** Asks the browser not to clear our data when space runs low. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function isStoragePersisted(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) ?? false;
  } catch {
    return false;
  }
}
