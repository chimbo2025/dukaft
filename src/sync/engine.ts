/**
 * Sync between this phone and the server (docs/04-sync.md).
 *
 * The phone keeps working offline from IndexedDB as before. Once linked to a
 * shop on the server, `syncNow` sends what changed on the phone since the
 * server last confirmed it, and saves what the server sends back. What the
 * server already has is remembered as a small key per record and customer,
 * so nothing is sent twice unless it changed (a record only changes by being
 * voided).
 *
 * Nothing here depends on React; src/sync/provider.tsx runs it in the app.
 */
import type { Customer, LedgerRecord, Product, Shop, Supplier } from "@/domain/records";
import type { Ledger } from "@/storage/ledger-service";
import type { LedgerData } from "@/storage/store";

export type Role = "owner" | "manager" | "employee";

/** The shop's package as the server sends it (docs/06-admin-packages.md). */
export type ShopPackage = {
  code: string;
  name: string;
  features: string[];
  limits: { staff: number | null; phones: number | null };
  /** Sent to owners only. */
  endsOn?: string | null;
};

/** A shop as the server describes it. */
export type ServerShop = Omit<Shop, "demo" | "margin"> & {
  margin?: number | null;
  isActive: boolean;
  role?: Role;
  package?: ShopPackage;
};

/** What the server's reader made of a sentence (docs/07-ai-model.md). Nothing is saved. */
export type DraftAnswer = {
  entry: Partial<LedgerRecord> & { type?: string; businessDate: string };
  customer: { id: string; name: string } | null;
  newCustomerName: string | null;
  missing: string[];
  sure: boolean;
  reader: string;
};

export type Rejection = {
  kind: "record" | "customer" | "product" | "supplier" | "shop";
  id: string | null;
  errors: string[];
};

/** What the phone remembers about its link, in local storage. */
export type SyncLink = {
  apiUrl: string;
  token: string;
  user: { name: string; email: string };
  shopId: string;
  role: Role;
  shopActive: boolean;
  /** The last package received; kept while offline. */
  package?: ShopPackage;
  cursor: number;
  sent: {
    records: Record<string, string>;
    customers: Record<string, string>;
    /** Absent in a link made before products existed; reading such a link starts a full pull. */
    products?: Record<string, string>;
    /** Absent in a link made before suppliers existed; reading such a link starts a full pull. */
    suppliers?: Record<string, string>;
    shop?: string;
  };
  rejected: Rejection[];
  lastSyncAt?: string;
  /** Why the last attempt failed: "offline", "unauthorized" or a server error code. */
  lastError?: string;
};

export type SignIn = {
  token: string;
  user: { name: string; email: string };
  shops: (ServerShop & { role: Role })[];
};

type SyncResponse = {
  role: Role;
  shop: ServerShop;
  accepted: {
    records: string[];
    customers: string[];
    products?: string[];
    suppliers?: string[];
  };
  rejected: Rejection[];
  cursor: number;
  more: boolean;
  customers: Customer[];
  products?: Product[];
  suppliers?: Supplier[];
  records: LedgerRecord[];
};

export interface KeyValue {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const LINK_KEY = "dukaledger.sync";
export const DEVICE_KEY = "dukaledger.device";
/** Records sent in one request; the rest go in the next one. */
export const PUSH_LIMIT = 500;
const TIMEOUT_MS = 20_000;
const MAX_ROUNDS = 50;

// --- what has changed --------------------------------------------------------

export const recordKey = (r: LedgerRecord) => (r.voidedAt ? "voided" : "active");
export const customerKey = (c: Customer) => JSON.stringify([c.name, c.phone ?? ""]);
export const supplierKey = (s: Supplier) => JSON.stringify([s.name, s.phone ?? ""]);
export const productKey = (p: Product) =>
  JSON.stringify([
    p.name,
    p.price ?? null,
    p.cost ?? null,
    p.trackStock,
    p.openingStock,
    p.lowStockAt ?? null,
    p.unit ?? null,
    p.archivedAt ?? null,
    p.barcode ?? null,
  ]);
export const shopKey = (s: Pick<Shop, "name" | "location"> & { margin?: number | null }) =>
  JSON.stringify([s.name, s.location, s.margin ?? null]);

/** The margin last sent or received, from a shop key (older keys have none). */
function sentMargin(key: string | undefined): number | null {
  try {
    const value = key ? (JSON.parse(key) as unknown[])[2] : null;
    return typeof value === "number" ? value : null;
  } catch {
    return null;
  }
}

export type Pending = {
  records: LedgerRecord[];
  customers: Customer[];
  products: Product[];
  suppliers: Supplier[];
  shop: boolean;
};

/** What the server does not have yet: records oldest first, so originals go before their corrections. */
export function pendingChanges(data: LedgerData, link: SyncLink): Pending {
  return {
    records: data.records
      .filter((r) => link.sent.records[r.id] !== recordKey(r))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    customers: data.customers.filter((c) => link.sent.customers[c.id] !== customerKey(c)),
    // Only owners and managers change the product list (docs/10-products.md).
    products:
      link.role === "employee"
        ? []
        : data.products.filter((p) => (link.sent.products ?? {})[p.id] !== productKey(p)),
    // Only owners and managers have suppliers (docs/12-units-and-suppliers.md).
    suppliers:
      link.role === "employee"
        ? []
        : data.suppliers.filter((s) => (link.sent.suppliers ?? {})[s.id] !== supplierKey(s)),
    shop: !!data.shop && link.role === "owner" && link.sent.shop !== shopKey(data.shop),
  };
}

export function pendingCount(data: LedgerData, link: SyncLink | null): number {
  if (!link) return 0;
  const p = pendingChanges(data, link);
  return (
    p.records.length +
    p.customers.length +
    p.products.length +
    p.suppliers.length +
    (p.shop ? 1 : 0)
  );
}

/** The phone's shop from the server's: same id, the server's details. */
export function phoneShop(server: ServerShop): Shop {
  return {
    id: server.id,
    name: server.name,
    location: server.location,
    openingCash: server.openingCash,
    openingDate: server.openingDate,
    createdAt: server.createdAt,
    ...(typeof server.margin === "number" ? { margin: server.margin } : {}),
  };
}

function defaultDeviceName(): string {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  for (const name of ["Android", "iPhone", "iPad", "Windows", "Mac", "Linux"]) {
    if (agent.includes(name)) return name;
  }
  return "";
}

export const browserStorage: KeyValue = {
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => localStorage.removeItem(key),
};

// --- the engine --------------------------------------------------------------

class SyncFailure extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export type SyncResult = { ok: true } | { ok: false; error: string };

export function createSync(options: {
  ledger: Ledger;
  apiUrl: string;
  storage?: KeyValue;
  fetch?: typeof fetch;
  clock?: () => Date;
  deviceName?: string;
}) {
  const { ledger } = options;
  const storage = options.storage ?? browserStorage;
  const doFetch = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const clock = options.clock ?? (() => new Date());
  const deviceName = options.deviceName ?? defaultDeviceName();
  const listeners = new Set<() => void>();

  let link: SyncLink | null = readLink();
  let running: Promise<SyncResult> | null = null;
  let again = false;
  let snapshot = { link, syncing: false };

  function readLink(): SyncLink | null {
    try {
      const raw = storage.get(LINK_KEY);
      const stored = raw ? (JSON.parse(raw) as SyncLink) : null;
      // A link made before products existed pulls everything again, once, to get the products.
      if (stored && (stored.sent.products === undefined || stored.sent.suppliers === undefined)) {
        const sent = {
          ...stored.sent,
          products: stored.sent.products ?? {},
          suppliers: stored.sent.suppliers ?? {},
        };
        return { ...stored, cursor: 0, sent };
      }
      return stored;
    } catch {
      return null;
    }
  }

  function changed() {
    snapshot = { link, syncing: running !== null };
    for (const listener of listeners) listener();
  }

  function save(next: SyncLink | null) {
    link = next;
    if (next) storage.set(LINK_KEY, JSON.stringify(next));
    else storage.remove(LINK_KEY);
    changed();
  }

  function deviceId(): string {
    let id = storage.get(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      storage.set(DEVICE_KEY, id);
    }
    return id;
  }

  async function call<T>(apiUrl: string, path: string, body: unknown, token?: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response: Response;
    try {
      response = await doFetch(`${apiUrl}/${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Token ${token}` } : {}),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new SyncFailure("offline");
    } finally {
      clearTimeout(timer);
    }
    if (response.status === 401) throw new SyncFailure("unauthorized");
    if (response.status === 429) throw new SyncFailure("throttled");
    if (response.status === 204) return undefined as T;
    let json: unknown = null;
    try {
      json = await response.json();
    } catch {
      // Not JSON: a proxy page or a server crash.
    }
    if (!response.ok) {
      // Our checks answer {errors: [...]}; permission checks answer {detail: "code"}.
      const body = json as { errors?: unknown; detail?: unknown } | null;
      const errors = body?.errors;
      const detail =
        typeof body?.detail === "string" && /^[a-z_]+$/.test(body.detail) ? body.detail : null;
      const first = Array.isArray(errors) && typeof errors[0] === "string" ? errors[0] : detail;
      throw new SyncFailure(first ?? (response.status === 404 ? "shop_not_found" : "server_error"));
    }
    return json as T;
  }

  async function round(current: SyncLink, tried: Set<string>, first: boolean) {
    const data = ledger.getData();
    if (!data.shop) throw new SyncFailure("no_shop");
    const pending = pendingChanges(data, current);
    const records = pending.records.filter((r) => !tried.has(r.id)).slice(0, PUSH_LIMIT);
    const customers = pending.customers.filter((c) => !tried.has(c.id));
    const products = pending.products.filter((p) => !tried.has(p.id));
    const suppliers = pending.suppliers.filter((s) => !tried.has(s.id));
    for (const item of [...records, ...customers, ...products, ...suppliers]) tried.add(item.id);
    const sendShop = first && pending.shop;
    const shop = data.shop;
    const body = {
      deviceId: deviceId(),
      deviceName,
      cursor: current.cursor,
      customers,
      records,
      products,
      suppliers,
      ...(sendShop
        ? {
            shop: {
              name: shop.name,
              location: shop.location,
              // Only a margin changed on this phone, so a rename never clears one set on the web.
              ...((shop.margin ?? null) !== sentMargin(current.sent.shop)
                ? { margin: shop.margin ?? null }
                : {}),
            },
          }
        : {}),
      ...(current.cursor === 0 && current.role === "owner"
        ? { opening: { openingCash: shop.openingCash, openingDate: shop.openingDate } }
        : {}),
    };
    const answer = await call<SyncResponse>(
      current.apiUrl,
      `shops/${current.shopId}/sync`,
      body,
      current.token,
    );

    // The link may have been dropped while the request was out.
    if (!link || link.shopId !== current.shopId) throw new SyncFailure("unlinked");
    const sent = {
      records: { ...link.sent.records },
      customers: { ...link.sent.customers },
      products: { ...link.sent.products },
      suppliers: { ...link.sent.suppliers },
      ...(link.sent.shop !== undefined ? { shop: link.sent.shop } : {}),
    };
    // Marked with what was sent, so a change made meanwhile is still sent later.
    const sentRecords = new Map(records.map((r) => [r.id, r]));
    const sentCustomers = new Map(customers.map((c) => [c.id, c]));
    for (const id of answer.accepted.records) {
      const r = sentRecords.get(id);
      if (r) sent.records[id] = recordKey(r);
    }
    const sentProducts = new Map(products.map((p) => [p.id, p]));
    for (const id of answer.accepted.products ?? []) {
      const p = sentProducts.get(id);
      if (p) sent.products[id] = productKey(p);
    }
    const sentSuppliers = new Map(suppliers.map((s) => [s.id, s]));
    for (const id of answer.accepted.suppliers ?? []) {
      const s = sentSuppliers.get(id);
      if (s) sent.suppliers[id] = supplierKey(s);
    }
    for (const id of answer.accepted.customers) {
      const c = sentCustomers.get(id);
      if (c) sent.customers[id] = customerKey(c);
    }
    for (const r of answer.records) sent.records[r.id] = recordKey(r);
    for (const c of answer.customers) sent.customers[c.id] = customerKey(c);
    for (const p of answer.products ?? []) sent.products[p.id] = productKey(p);
    for (const s of answer.suppliers ?? []) sent.suppliers[s.id] = supplierKey(s);
    sent.shop = shopKey(answer.shop);

    const local = ledger.getData().shop;
    await ledger.applyServerChanges({
      ...(local ? { shop: { ...phoneShop(answer.shop), id: local.id } } : {}),
      customers: answer.customers,
      products: answer.products ?? [],
      suppliers: answer.suppliers ?? [],
      records: answer.records,
    });
    save({
      ...link,
      role: answer.role,
      shopActive: answer.shop.isActive,
      ...(answer.shop.package ? { package: answer.shop.package } : {}),
      cursor: answer.cursor,
      sent,
    });
    const more = answer.more || pending.records.some((r) => !tried.has(r.id));
    return { rejected: answer.rejected, more };
  }

  async function run(): Promise<SyncResult> {
    const start = link;
    if (!start) return { ok: false, error: "not_linked" };
    const tried = new Set<string>();
    const rejected: Rejection[] = [];
    try {
      for (let i = 0; i < MAX_ROUNDS; i++) {
        if (!link) throw new SyncFailure("unlinked");
        const result = await round(link, tried, i === 0);
        rejected.push(...result.rejected);
        if (!result.more) break;
      }
      if (link) {
        const { lastError: _, ...rest } = link;
        save({ ...rest, rejected, lastSyncAt: clock().toISOString() });
      }
      return { ok: true };
    } catch (error) {
      const code = error instanceof SyncFailure ? error.code : "server_error";
      if (!(error instanceof SyncFailure)) console.error(error);
      if (link && code !== "unlinked") save({ ...link, lastError: code });
      return { ok: false, error: code };
    }
  }

  const engine = {
    /** For useSyncExternalStore: the same object until something changes. */
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Checks the email and password; nothing is stored until `link`. */
    async signIn(
      email: string,
      password: string,
    ): Promise<{ ok: true; value: SignIn } | { ok: false; error: string }> {
      try {
        const value = await call<SignIn>(options.apiUrl, "auth/login", { email, password });
        return { ok: true, value };
      } catch (error) {
        const code = error instanceof SyncFailure ? error.code : "server_error";
        return { ok: false, error: code === "unauthorized" ? "credentials_wrong" : code };
      }
    },

    /**
     * Joins this phone to a server shop. The phone's records keep their ids and
     * move under the server shop; the server's name and location replace the
     * phone's. A phone with no shop yet takes the server's.
     */
    async link(session: SignIn, shopId: string): Promise<SyncResult> {
      const server = session.shops.find((s) => s.id === shopId);
      if (!server) return { ok: false, error: "shop_not_found" };
      const local = ledger.getData().shop;
      if (local?.demo) return { ok: false, error: "demo_shop" };
      const shop = phoneShop(server);
      if (local) {
        // Keep the phone's opening count: the server uses it only if it has no records.
        await ledger.moveToShop({
          ...shop,
          openingCash: local.openingCash,
          openingDate: local.openingDate,
        });
      } else {
        await ledger.replaceAll({ shop, customers: [], products: [], suppliers: [], records: [] });
      }
      save({
        apiUrl: options.apiUrl,
        token: session.token,
        user: { name: session.user.name, email: session.user.email },
        shopId: server.id,
        role: server.role,
        shopActive: server.isActive,
        ...(server.package ? { package: server.package } : {}),
        cursor: 0,
        sent: { records: {}, customers: {}, products: {}, suppliers: {}, shop: shopKey(shop) },
        rejected: [],
      });
      const result = await engine.syncNow();
      // The package's phone limit is full: this phone is not linked after all.
      if (!result.ok && result.error === "limit_phones") save(null);
      return result;
    },

    /** Asks the server's reader for a draft of a sentence. Needs a link and a connection. */
    async draft(
      text: string,
    ): Promise<{ ok: true; value: DraftAnswer } | { ok: false; error: string }> {
      if (!link) return { ok: false, error: "not_linked" };
      try {
        const value = await call<DraftAnswer>(
          link.apiUrl,
          `shops/${link.shopId}/draft`,
          { text },
          link.token,
        );
        return { ok: true, value };
      } catch (error) {
        return { ok: false, error: error instanceof SyncFailure ? error.code : "server_error" };
      }
    },

    /** The sentence and what was saved, kept on the server to train the model. Best effort. */
    async sendExample(example: {
      text: string;
      reader: string;
      draft: DraftAnswer["entry"];
      entry: unknown;
    }): Promise<void> {
      if (!link) return;
      try {
        await call(
          link.apiUrl,
          `shops/${link.shopId}/draft/examples`,
          { ...example, source: "phone" },
          link.token,
        );
      } catch {
        // Offline or refused: the entry is saved anyway; only the example is lost.
      }
    },

    /** Stops syncing. Every record stays on the phone. */
    async unlink() {
      const current = link;
      save(null);
      if (current) {
        try {
          await call(current.apiUrl, "auth/logout", {}, current.token);
        } catch {
          // Offline or already logged out: the token expires on its own.
        }
      }
    },

    /** Sends and receives now. A call while one is running runs once more after it. */
    syncNow(): Promise<SyncResult> {
      if (running) {
        again = true;
        return running;
      }
      running = (async () => {
        let result: SyncResult;
        do {
          again = false;
          result = await run();
        } while (again && result.ok);
        return result;
      })();
      changed();
      return running.finally(() => {
        running = null;
        changed();
      });
    },
  };
  return engine;
}

export type SyncEngine = ReturnType<typeof createSync>;
