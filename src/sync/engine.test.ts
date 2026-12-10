import { describe, expect, it } from "vitest";
import { customerBalance } from "@/domain/ledger";
import type { Customer, LedgerRecord, Product, Sale, Supplier } from "@/domain/records";
import { createLedger } from "@/storage/ledger-service";
import { createMemoryStore } from "@/storage/store";
import {
  createSync,
  LINK_KEY,
  pendingCount,
  type KeyValue,
  type Rejection,
  type Role,
  type ServerShop,
} from "./engine";

const API = "http://server/api/v1";
const NOW = new Date("2026-12-07T10:00:00Z");
const TODAY = "2026-12-07";
const SHOP_ID = "11111111-1111-4111-8111-111111111111";

/**
 * Just enough of the server's sync endpoint to test the phone against:
 * versions, accept/reject, void wins, employees cannot void, suspended
 * shops cannot send. The real rules are tested in the backend.
 */
function fakeServer(role: Role = "owner") {
  let version = 0;
  const server = {
    role,
    shop: {
      id: SHOP_ID,
      name: "Duka la Server",
      location: "Mjini",
      openingCash: 20000,
      openingDate: "2026-12-01",
      createdAt: "2026-12-01T05:00:00Z",
      isActive: true,
    } as ServerShop,
    records: new Map<string, { record: LedgerRecord; version: number }>(),
    customers: new Map<string, { customer: Customer; version: number }>(),
    products: new Map<string, { product: Product; version: number }>(),
    suppliers: new Map<string, { supplier: Supplier; version: number }>(),
    package: {
      code: "msingi",
      name: "Kifurushi cha msingi",
      features: ["sync", "web_records", "staff", "reports", "statements"],
      limits: { staff: null, phones: null },
      endsOn: null,
    } as {
      code: string;
      name: string;
      features: string[];
      limits: { staff: number | null; phones: number | null };
      endsOn: string | null;
    },
    devices: new Set<string>(),
    /** Record ids the server will refuse, as if a check failed. */
    refuse: new Set<string>(),
    requests: [] as { path: string; body: Record<string, unknown> }[],
    online: true,
    pullLimit: 1000,

    /** The next version number, for changes made "on the web" in a test. */
    bump: () => ++version,

    addRecord(record: LedgerRecord) {
      server.records.set(record.id, { record: { ...record, shopId: SHOP_ID }, version: ++version });
    },

    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      if (!server.online) throw new TypeError("Failed to fetch");
      const path = String(input).replace(API + "/", "");
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      server.requests.push({ path, body });
      const json = (status: number, data: unknown) =>
        new Response(JSON.stringify(data), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      if (path === "auth/login") {
        if (body["password"] !== "siri12345") return json(400, { errors: ["credentials_wrong"] });
        return json(200, {
          token: "tok",
          user: { id: 1, name: "Mama", email: "mama@example.com" },
          shops: [{ ...server.shop, role: server.role, package: server.package }],
        });
      }
      if (path === "auth/logout") return new Response(null, { status: 204 });
      if (path === `shops/${SHOP_ID}/draft`) {
        return json(200, {
          entry: {
            type: "sale",
            businessDate: TODAY,
            description: "Sukari",
            total: 3000,
            paidCash: 3000,
            paidMobile: 0,
          },
          customer: null,
          newCustomerName: null,
          missing: [],
          sure: true,
          reader: "rules-1",
        });
      }
      if (path === `shops/${SHOP_ID}/draft/examples`) return json(201, { id: 1 });
      if (path !== `shops/${SHOP_ID}/sync`) return json(404, { errors: ["shop_not_found"] });

      const rejected: Rejection[] = [];
      const accepted = {
        records: [] as string[],
        customers: [] as string[],
        products: [] as string[],
        suppliers: [] as string[],
      };
      const suppliers = (body["suppliers"] ?? []) as Supplier[];
      const products = (body["products"] ?? []) as Product[];
      const customers = (body["customers"] ?? []) as Customer[];
      const records = (body["records"] ?? []) as LedgerRecord[];
      const device = String(body["deviceId"]);
      if (!server.devices.has(device)) {
        const max = server.package.limits.phones;
        // Like DRF's permission errors: {detail: code}.
        if (max !== null && server.devices.size >= max)
          return json(403, { detail: "limit_phones" });
        server.devices.add(device);
      }
      const reason = !server.shop.isActive
        ? "shop_suspended"
        : !server.package.features.includes("sync")
          ? "feature_not_included"
          : null;
      if (body["shop"] && !reason) {
        const details = body["shop"] as { name: string; location: string };
        server.shop = { ...server.shop, ...details };
      }
      for (const c of customers) {
        if (reason) rejected.push({ kind: "customer", id: c.id, errors: [reason] });
        else {
          server.customers.set(c.id, { customer: { ...c, shopId: SHOP_ID }, version: ++version });
          accepted.customers.push(c.id);
        }
      }
      for (const p of products) {
        // Like the real server: only owners and managers change the list.
        if (reason) rejected.push({ kind: "product", id: p.id, errors: [reason] });
        else if (server.role === "employee")
          rejected.push({ kind: "product", id: p.id, errors: ["role_not_allowed"] });
        else {
          server.products.set(p.id, { product: { ...p, shopId: SHOP_ID }, version: ++version });
          accepted.products.push(p.id);
        }
      }
      for (const sp of suppliers) {
        if (reason) rejected.push({ kind: "supplier", id: sp.id, errors: [reason] });
        else if (server.role === "employee")
          rejected.push({ kind: "supplier", id: sp.id, errors: ["role_not_allowed"] });
        else {
          server.suppliers.set(sp.id, {
            supplier: { ...sp, shopId: SHOP_ID },
            version: ++version,
          });
          accepted.suppliers.push(sp.id);
        }
      }
      for (const r of records) {
        const stored = server.records.get(r.id);
        if (reason) rejected.push({ kind: "record", id: r.id, errors: [reason] });
        else if (server.refuse.has(r.id))
          rejected.push({ kind: "record", id: r.id, errors: ["exceeds_balance"] });
        else if (stored) {
          if (r.voidedAt && !stored.record.voidedAt) {
            if (server.role === "employee") {
              rejected.push({ kind: "record", id: r.id, errors: ["role_not_allowed"] });
              continue;
            }
            stored.record = {
              ...stored.record,
              voidedAt: r.voidedAt,
              voidReason: r.voidReason ?? "",
            };
            stored.version = ++version;
          }
          accepted.records.push(r.id);
        } else {
          server.addRecord(r);
          accepted.records.push(r.id);
        }
      }
      const cursor = Number(body["cursor"] ?? 0);
      const newer = [...server.records.values()]
        .filter((x) => x.version > cursor)
        .sort((a, b) => a.version - b.version);
      const page = newer.slice(0, server.pullLimit);
      const more = newer.length > page.length;
      const next = more ? page[page.length - 1]!.version : version;
      return json(200, {
        role: server.role,
        shop: { ...server.shop, role: server.role, package: server.package },
        accepted,
        rejected,
        serverTime: NOW.toISOString(),
        cursor: next,
        more,
        customers: [...server.customers.values()]
          .filter((x) => x.version > cursor && x.version <= next)
          .map((x) => x.customer),
        products: [...server.products.values()]
          .filter((x) => x.version > cursor && x.version <= next)
          .map((x) => x.product),
        suppliers:
          server.role === "employee"
            ? []
            : [...server.suppliers.values()]
                .filter((x) => x.version > cursor && x.version <= next)
                .map((x) => x.supplier),
        records: page.map((x) => x.record),
      });
    }) as typeof fetch,
  };
  return server;
}

function memoryKeyValue(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: (k) => data.get(k) ?? null,
    set: (k, v) => void data.set(k, v),
    remove: (k) => void data.delete(k),
  };
}

const sale = (description: string, total: number): Omit<Sale, "id" | "shopId" | "createdAt"> => ({
  type: "sale",
  businessDate: TODAY,
  description,
  total,
  paidCash: total,
  paidMobile: 0,
});

async function phone(server = fakeServer(), withShop = true) {
  let tick = 0;
  // Each record gets a later time, so "oldest first" is well defined.
  const clock = () => new Date(NOW.getTime() + tick++ * 1000);
  const ledger = createLedger(createMemoryStore(), clock);
  if (withShop)
    await ledger.createShop({ name: "Duka la Simu", location: "", openingCash: "5,000" });
  const storage = memoryKeyValue();
  const sync = createSync({ ledger, apiUrl: API, storage, fetch: server.fetch, clock });
  const linkUp = async () => {
    const session = await sync.signIn("mama@example.com", "siri12345");
    if (!session.ok) throw new Error(session.error);
    return sync.link(session.value, SHOP_ID);
  };
  return { server, ledger, sync, storage, linkUp };
}

const syncBodies = (server: ReturnType<typeof fakeServer>) =>
  server.requests.filter((r) => r.path.endsWith("/sync")).map((r) => r.body);

describe("sync engine", () => {
  it("refuses a wrong password and stores nothing", async () => {
    const { sync, storage } = await phone();
    expect(await sync.signIn("mama@example.com", "wrong")).toEqual({
      ok: false,
      error: "credentials_wrong",
    });
    expect(storage.data.has(LINK_KEY)).toBe(false);
  });

  it("links a phone's own records to the server shop and sends them once", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await ledger.addRecord(sale("Mkate", 500));
    await ledger.addRecord(sale("Sukari", 2500));
    expect(await linkUp()).toEqual({ ok: true });

    const data = ledger.getData();
    expect(data.shop).toMatchObject({ id: SHOP_ID, name: "Duka la Server", location: "Mjini" });
    expect(data.records.every((r) => r.shopId === SHOP_ID)).toBe(true);
    expect(server.records.size).toBe(2);
    expect(pendingCount(data, sync.getSnapshot().link)).toBe(0);

    // The phone's opening count goes along with the first sync, for the owner.
    expect(syncBodies(server)[0]!["opening"]).toEqual({
      openingCash: 5000,
      openingDate: TODAY,
    });

    await sync.syncNow();
    expect(syncBodies(server)[1]).toMatchObject({ records: [], customers: [] });
    expect(syncBodies(server)[1]!["shop"]).toBeUndefined();
  });

  it("only sends changes: a new sale, then a void of it", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await ledger.addRecord(sale("Mkate", 500));
    await linkUp();
    const added = await ledger.addRecord(sale("Maziwa", 1200));
    if (!added.ok) throw new Error();
    await sync.syncNow();
    expect((syncBodies(server).at(-1)!["records"] as LedgerRecord[]).map((r) => r.id)).toEqual([
      added.value.id,
    ]);

    await ledger.voidRecord(added.value.id, "Nimekosea");
    await sync.syncNow();
    const sent = syncBodies(server).at(-1)!["records"] as LedgerRecord[];
    expect(sent).toHaveLength(1);
    expect(sent[0]!.voidedAt).toBeDefined();
    expect(server.records.get(added.value.id)!.record.voidedAt).toBeDefined();
  });

  it("saves records and voids made elsewhere", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    const id = crypto.randomUUID();
    server.addRecord({ ...sale("Unga", 3000), id, shopId: SHOP_ID, createdAt: NOW.toISOString() });
    await sync.syncNow();
    expect(ledger.getData().records.find((r) => r.id === id)).toMatchObject({ total: 3000 });

    const stored = server.records.get(id)!;
    server.addRecord({ ...stored.record, voidedAt: NOW.toISOString(), voidReason: "Imerudishwa" });
    await sync.syncNow();
    expect(ledger.getData().records.find((r) => r.id === id)!.voidedAt).toBeDefined();
    expect(ledger.getData().records).toHaveLength(1);
  });

  it("a new phone takes the server's shop, customers and records", async () => {
    const server = fakeServer();
    const first = await phone(server);
    const c = await first.ledger.addCustomer({ name: "Juma", phone: "" });
    if (!c.ok) throw new Error();
    await first.ledger.addRecord({
      ...sale("Mchele", 4000),
      paidCash: 1000,
      customerId: c.value.id,
    });
    await first.linkUp();

    const second = await phone(server, false);
    await second.linkUp();
    const data = second.ledger.getData();
    expect(data.shop?.id).toBe(SHOP_ID);
    expect(data.customers.map((x) => x.name)).toEqual(["Juma"]);
    expect(customerBalance(data.records, c.value.id)).toBe(3000);
    expect(pendingCount(data, second.sync.getSnapshot().link)).toBe(0);
  });

  it("keeps a rejected record on the phone, lists it, and sends it again later", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    const added = await ledger.addRecord(sale("Soda", 800));
    if (!added.ok) throw new Error();
    server.refuse.add(added.value.id);
    await sync.syncNow();
    const link = sync.getSnapshot().link!;
    expect(link.rejected).toEqual([
      { kind: "record", id: added.value.id, errors: ["exceeds_balance"] },
    ]);
    expect(ledger.getData().records).toHaveLength(1);
    expect(pendingCount(ledger.getData(), link)).toBe(1);

    server.refuse.clear();
    await sync.syncNow();
    expect(sync.getSnapshot().link!.rejected).toEqual([]);
    expect(server.records.has(added.value.id)).toBe(true);
  });

  it("an employee's void is rejected, but stays voided on the phone", async () => {
    const { server, ledger, sync, linkUp } = await phone(fakeServer("employee"));
    await linkUp();
    const added = await ledger.addRecord(sale("Chai", 300));
    if (!added.ok) throw new Error();
    await sync.syncNow();
    await ledger.voidRecord(added.value.id, "Kosa");
    await sync.syncNow();
    expect(sync.getSnapshot().link!.rejected[0]).toMatchObject({ errors: ["role_not_allowed"] });
    expect(ledger.getData().records[0]!.voidedAt).toBeDefined();
    // An employee does not send the phone's opening count.
    expect(syncBodies(server)[0]!["opening"]).toBeUndefined();
  });

  it("a suspended shop still receives but its changes wait", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    server.shop.isActive = false;
    await ledger.addRecord(sale("Sabuni", 1500));
    await sync.syncNow();
    const link = sync.getSnapshot().link!;
    expect(link.shopActive).toBe(false);
    expect(link.rejected[0]!.errors).toEqual(["shop_suspended"]);
    expect(pendingCount(ledger.getData(), link)).toBe(1);
  });

  it("the owner's shop name goes to the server; the server's comes back", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    await ledger.updateShop({ name: "Duka Jipya", location: "Mjini" });
    await sync.syncNow();
    expect(server.shop.name).toBe("Duka Jipya");

    server.shop.name = "Duka la Wavuti";
    await sync.syncNow();
    expect(ledger.getData().shop!.name).toBe("Duka la Wavuti");
  });

  it("the margin travels both ways, and a rename never clears one set on the web", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    server.shop.margin = 15;
    await sync.syncNow();
    expect(ledger.getData().shop!.margin).toBe(15);

    // The web changes the margin while the phone renames the shop: the rename sends no margin.
    server.shop.margin = 30;
    await ledger.updateShop({ name: "Duka Jipya", location: "Mjini" });
    await sync.syncNow();
    expect(server.shop.name).toBe("Duka Jipya");
    expect(server.shop.margin).toBe(30);
    expect(ledger.getData().shop!.margin).toBe(30);

    await ledger.updateShop({ name: "Duka Jipya", location: "Mjini", margin: 22 });
    await sync.syncNow();
    expect(server.shop.margin).toBe(22);
    await ledger.updateShop({ name: "Duka Jipya", location: "Mjini", margin: null });
    await sync.syncNow();
    expect(server.shop.margin).toBeNull();
  });

  it("products travel both ways; an employee's phone does not send them", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    const made = await ledger.addProduct({
      name: "Unga",
      price: "2500",
      cost: "2000",
      trackStock: true,
      openingStock: "10",
    });
    if (!made.ok) throw new Error("not saved");
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(1);
    await sync.syncNow();
    expect(server.products.get(made.value.id)?.product.name).toBe("Unga");
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(0);

    // A product added on the web comes to the phone, then a change here goes back.
    server.products.set("web-product", {
      product: {
        id: "web-product",
        shopId: SHOP_ID,
        name: "Sukari",
        trackStock: false,
        openingStock: 0,
        createdAt: NOW.toISOString(),
      },
      version: server.bump(),
    });
    await sync.syncNow();
    expect(
      ledger
        .getData()
        .products.map((p) => p.name)
        .sort(),
    ).toEqual(["Sukari", "Unga"]);
    await ledger.setProductArchived(made.value.id, true);
    await sync.syncNow();
    expect(server.products.get(made.value.id)?.product.archivedAt).toBeTruthy();
  });

  it("an employee's phone gets products but never sends them", async () => {
    const { server, ledger, sync, linkUp } = await phone(fakeServer("employee"));
    await linkUp();
    await ledger.addProduct({
      name: "Chai",
      price: "",
      cost: "",
      trackStock: false,
      openingStock: "",
    });
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(0);
    await sync.syncNow();
    expect(server.products.size).toBe(0);
  });

  it("suppliers travel both ways; an employee's phone neither sends nor gets them", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    const made = await ledger.addSupplier({ name: "Bakhresa", phone: "0712345678" });
    if (!made.ok) throw new Error("not saved");
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(1);
    await sync.syncNow();
    expect(server.suppliers.get(made.value.id)?.supplier.name).toBe("Bakhresa");
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(0);
    server.suppliers.set("web-supplier", {
      supplier: {
        id: "web-supplier",
        shopId: SHOP_ID,
        name: "Azam",
        createdAt: NOW.toISOString(),
      } as Supplier,
      version: server.bump(),
    });
    await sync.syncNow();
    expect(
      ledger
        .getData()
        .suppliers.map((s) => s.name)
        .sort(),
    ).toEqual(["Azam", "Bakhresa"]);
  });

  it("a barcode travels to the server and back", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    const made = await ledger.addProduct({
      name: "Sukari",
      price: "",
      cost: "",
      trackStock: false,
      openingStock: "",
      barcode: "111222",
    });
    if (!made.ok) throw new Error("not saved");
    await sync.syncNow();
    expect(server.products.get(made.value.id)?.product.barcode).toBe("111222");
    await ledger.updateProduct(made.value.id, {
      name: "Sukari",
      price: "",
      cost: "",
      trackStock: false,
      openingStock: "",
      barcode: "",
    });
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(1);
  });

  it("an employee's phone never sends suppliers", async () => {
    const { server, ledger, sync, linkUp } = await phone(fakeServer("employee"));
    await linkUp();
    await ledger.addSupplier({ name: "Azam", phone: "" });
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(0);
    await sync.syncNow();
    expect(server.suppliers.size).toBe(0);
  });

  it("a link made before products existed pulls everything again once", async () => {
    const { server, storage, linkUp } = await phone();
    await linkUp();
    const old = JSON.parse(storage.get("dukaledger.sync")!);
    delete old.sent.products;
    old.cursor = 99;
    storage.set("dukaledger.sync", JSON.stringify(old));
    const reread = createSync({
      ledger: createLedger(createMemoryStore(), () => NOW),
      storage,
      apiUrl: API,
      fetch: server.fetch,
    });
    expect(reread.getSnapshot().link?.cursor).toBe(0);
    expect(reread.getSnapshot().link?.sent.products).toEqual({});
  });

  it("remembers nothing new when offline and says so", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    server.online = false;
    await ledger.addRecord(sale("Mkate", 500));
    expect(await sync.syncNow()).toEqual({ ok: false, error: "offline" });
    expect(sync.getSnapshot().link!.lastError).toBe("offline");
    expect(pendingCount(ledger.getData(), sync.getSnapshot().link)).toBe(1);

    server.online = true;
    expect(await sync.syncNow()).toEqual({ ok: true });
    expect(sync.getSnapshot().link!.lastError).toBeUndefined();
    expect(server.records.size).toBe(1);
  });

  it("follows pages until the server has sent everything", async () => {
    const server = fakeServer();
    for (let i = 0; i < 7; i++) {
      server.addRecord({
        ...sale(`Kitu ${i}`, 100),
        id: crypto.randomUUID(),
        shopId: SHOP_ID,
        createdAt: NOW.toISOString(),
      });
    }
    server.pullLimit = 3;
    const { ledger, linkUp } = await phone(server, false);
    await linkUp();
    expect(ledger.getData().records).toHaveLength(7);
    expect(syncBodies(server).length).toBe(3);
  });

  it("will not link the sample shop", async () => {
    const server = fakeServer();
    const ledger = createLedger(createMemoryStore(), () => NOW);
    await ledger.createShop({ name: "Mfano", location: "", openingCash: "0" }, true);
    const sync = createSync({
      ledger,
      apiUrl: API,
      storage: memoryKeyValue(),
      fetch: server.fetch,
    });
    const session = await sync.signIn("mama@example.com", "siri12345");
    if (!session.ok) throw new Error();
    expect(await sync.link(session.value, SHOP_ID)).toEqual({ ok: false, error: "demo_shop" });
    expect(sync.getSnapshot().link).toBeNull();
  });

  it("unlinking keeps every record and the link survives a reload until then", async () => {
    const { server, ledger, sync, storage, linkUp } = await phone();
    await ledger.addRecord(sale("Mkate", 500));
    await linkUp();
    const reloaded = createSync({ ledger, apiUrl: API, storage, fetch: server.fetch });
    expect(reloaded.getSnapshot().link?.shopId).toBe(SHOP_ID);

    await sync.unlink();
    expect(sync.getSnapshot().link).toBeNull();
    expect(storage.data.has(LINK_KEY)).toBe(false);
    expect(ledger.getData().records).toHaveLength(1);
    expect(server.requests.at(-1)!.path).toBe("auth/logout");
  });

  it("keeps the package the server sent, for when the phone is offline", async () => {
    const { server, ledger, sync, storage, linkUp } = await phone();
    await linkUp();
    expect(sync.getSnapshot().link!.package!.name).toBe("Kifurushi cha msingi");
    server.package = { ...server.package, name: "Biashara", endsOn: "2027-01-06" };
    await sync.syncNow();
    server.online = false;
    const reloaded = createSync({ ledger, apiUrl: API, storage, fetch: server.fetch });
    await reloaded.syncNow();
    expect(reloaded.getSnapshot().link!.package).toMatchObject({
      name: "Biashara",
      endsOn: "2027-01-06",
    });
  });

  it("without sync in the package, records wait on the phone with the reason", async () => {
    const { server, ledger, sync, linkUp } = await phone();
    await linkUp();
    server.package = { ...server.package, features: ["web_records"] };
    await ledger.addRecord(sale("Mkate", 500));
    await sync.syncNow();
    const link = sync.getSnapshot().link!;
    expect(link.rejected[0]!.errors).toEqual(["feature_not_included"]);
    expect(pendingCount(ledger.getData(), link)).toBe(1);
    expect(server.records.size).toBe(0);
  });

  it("a phone over the package's phone limit is not linked, and keeps its records", async () => {
    const server = fakeServer();
    server.package = { ...server.package, limits: { staff: null, phones: 1 } };
    await (await phone(server)).linkUp();
    const second = await phone(server);
    await second.ledger.addRecord(sale("Chai", 300));
    expect(await second.linkUp()).toEqual({ ok: false, error: "limit_phones" });
    expect(second.sync.getSnapshot().link).toBeNull();
    expect(second.ledger.getData().records).toHaveLength(1);
  });

  it("asks the server to read a sentence, and sends the example after saving", async () => {
    const { server, sync, linkUp } = await phone();
    expect(await sync.draft("nimeuza sukari 3000")).toEqual({ ok: false, error: "not_linked" });
    await linkUp();
    const result = await sync.draft("nimeuza sukari 3000");
    if (!result.ok) throw new Error(result.error);
    expect(result.value.entry).toMatchObject({ type: "sale", total: 3000 });

    await sync.sendExample({
      text: "nimeuza sukari 3000",
      reader: "rules-1",
      draft: result.value.entry,
      entry: result.value.entry,
    });
    expect(server.requests.at(-1)).toMatchObject({
      path: `shops/${SHOP_ID}/draft/examples`,
      body: { text: "nimeuza sukari 3000", source: "phone" },
    });

    server.online = false;
    expect(await sync.draft("nimeuza sukari 3000")).toEqual({ ok: false, error: "offline" });
    // Losing an example is harmless.
    await expect(
      sync.sendExample({ text: "x", reader: "r", draft: { businessDate: TODAY }, entry: {} }),
    ).resolves.toBeUndefined();
  });
});
