/**
 * Ledger storage on the phone, in IndexedDB. Uses the browser API directly
 * to avoid a dependency. Each write is one transaction, so a crash never
 * leaves half a correction saved.
 */
import type { Customer, LedgerRecord, Shop } from "@/domain/records";
import type { LedgerData, LedgerStore } from "./store";

const DB_NAME = "dukaft";
const DB_VERSION = 1;
const SHOP = "shop";
const CUSTOMERS = "customers";
const RECORDS = "records";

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
      // Version 1. Later versions add migrations here, never drop data.
      if (!db.objectStoreNames.contains(SHOP)) db.createObjectStore(SHOP, { keyPath: "id" });
      if (!db.objectStoreNames.contains(CUSTOMERS)) {
        db.createObjectStore(CUSTOMERS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(RECORDS)) {
        const records = db.createObjectStore(RECORDS, { keyPath: "id" });
        records.createIndex("businessDate", "businessDate");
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
      const tx = (await db()).transaction([SHOP, CUSTOMERS, RECORDS], "readonly");
      const [shops, customers, records] = await Promise.all([
        promisify(tx.objectStore(SHOP).getAll() as IDBRequest<Shop[]>),
        promisify(tx.objectStore(CUSTOMERS).getAll() as IDBRequest<Customer[]>),
        promisify(tx.objectStore(RECORDS).getAll() as IDBRequest<LedgerRecord[]>),
      ]);
      return { shop: shops[0] ?? null, customers, records };
    },
    saveShop: (shop) => write([SHOP], (tx) => tx.objectStore(SHOP).put(shop)),
    saveCustomer: (customer) => write([CUSTOMERS], (tx) => tx.objectStore(CUSTOMERS).put(customer)),
    saveRecords: (records) =>
      write([RECORDS], (tx) => {
        const store = tx.objectStore(RECORDS);
        for (const r of records) store.put(r);
      }),
    replaceAll: (data: LedgerData) =>
      write([SHOP, CUSTOMERS, RECORDS], (tx) => {
        for (const name of [SHOP, CUSTOMERS, RECORDS]) tx.objectStore(name).clear();
        if (data.shop) tx.objectStore(SHOP).put(data.shop);
        for (const c of data.customers) tx.objectStore(CUSTOMERS).put(c);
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
