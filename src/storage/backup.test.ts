import { describe, expect, it } from "vitest";
import { customerBalances, daySummary, expectedCash } from "@/domain/ledger";
import { backupFileName, createBackup, parseBackup } from "./backup";
import { demoData } from "./demo";
import { createLedger } from "./ledger-service";
import { createMemoryStore, emptyData } from "./store";

const TODAY = "2026-12-07";
const NOW = new Date("2026-12-07T15:00:00Z");

describe("backup", () => {
  it("restores to the same totals on another phone", async () => {
    const original = demoData(TODAY, NOW);
    const text = JSON.stringify(createBackup(original, NOW));

    const restored = parseBackup(text);
    if (!restored.ok) throw new Error("backup did not parse");

    const otherPhone = createLedger(createMemoryStore(), () => NOW);
    const { exportedAt, ...data } = restored.value;
    await otherPhone.replaceAll(data);
    const after = otherPhone.getData();

    expect(exportedAt).toBe(NOW.toISOString());
    expect(after).toEqual(original);
    expect(customerBalances(after.records)).toEqual(customerBalances(original.records));
    expect(daySummary(after.records, TODAY)).toEqual(daySummary(original.records, TODAY));
    expect(expectedCash(after.records, after.shop!, TODAY)).toBe(
      expectedCash(original.records, original.shop!, TODAY),
    );
  });

  it("keeps the shop's margin", () => {
    const original = demoData(TODAY, NOW);
    original.shop = { ...original.shop!, margin: 25 };
    const restored = parseBackup(JSON.stringify(createBackup(original, NOW)));
    expect(restored.ok && restored.value.shop?.margin).toBe(25);
    const bad = { ...createBackup(original, NOW), shop: { ...original.shop, margin: 120 } };
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
  });

  it("keeps products, and an older backup without products restores with none", async () => {
    const original = demoData(TODAY, NOW);
    original.products = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        shopId: original.shop!.id,
        name: "Unga",
        price: 2500,
        trackStock: true,
        openingStock: 10,
        barcode: "6001234567890",
        createdAt: NOW.toISOString(),
      },
    ];
    const restored = parseBackup(JSON.stringify(createBackup(original, NOW)));
    expect(restored.ok && restored.value.products).toEqual(original.products);

    const { products: _none, ...older } = createBackup(original, NOW);
    const oldRestored = parseBackup(JSON.stringify(older));
    expect(oldRestored.ok && oldRestored.value.products).toEqual([]);

    // A product of another shop, or a duplicate id, makes the file invalid.
    const wrongShop = createBackup(original, NOW);
    wrongShop.products = [
      { ...original.products[0]!, shopId: "22222222-2222-4222-8222-222222222222" },
    ];
    expect(parseBackup(JSON.stringify(wrongShop)).ok).toBe(false);
    const twice = createBackup(original, NOW);
    twice.products = [original.products[0]!, original.products[0]!];
    expect(parseBackup(JSON.stringify(twice)).ok).toBe(false);
  });

  it("keeps suppliers, and an older backup without suppliers restores with none", () => {
    const original = demoData(TODAY, NOW);
    original.suppliers = [
      {
        id: "33333333-3333-4333-8333-333333333333",
        shopId: original.shop!.id,
        name: "Bakhresa",
        createdAt: NOW.toISOString(),
      },
    ];
    const restored = parseBackup(JSON.stringify(createBackup(original, NOW)));
    expect(restored.ok && restored.value.suppliers).toEqual(original.suppliers);
    const { suppliers: _none, ...older } = createBackup(original, NOW);
    const old = parseBackup(JSON.stringify(older));
    expect(old.ok && old.value.suppliers).toEqual([]);
    const twice = createBackup(original, NOW);
    twice.suppliers = [original.suppliers[0]!, original.suppliers[0]!];
    expect(parseBackup(JSON.stringify(twice)).ok).toBe(false);
  });

  it("keeps credit purchases and supplier payments, and refuses an unknown supplier", () => {
    const original = demoData(TODAY, NOW);
    const supplierId = "33333333-3333-4333-8333-333333333333";
    original.suppliers = [
      { id: supplierId, shopId: original.shop!.id, name: "Bakhresa", createdAt: NOW.toISOString() },
    ];
    const common = {
      shopId: original.shop!.id,
      businessDate: TODAY,
      createdAt: NOW.toISOString(),
    };
    original.records = [
      ...original.records,
      {
        ...common,
        id: "44444444-4444-4444-8444-444444444444",
        type: "expense",
        description: "Unga",
        amount: 40000,
        method: "cash",
        category: "stock",
        supplierId,
        owed: 30000,
      },
      {
        ...common,
        id: "55555555-5555-4555-8555-555555555555",
        type: "supplierPayment",
        supplierId,
        amount: 5000,
        method: "mobile",
      },
    ];
    const restored = parseBackup(JSON.stringify(createBackup(original, NOW)));
    expect(restored.ok && restored.value.records).toEqual(original.records);
    const lost = createBackup(original, NOW);
    lost.suppliers = [];
    expect(parseBackup(JSON.stringify(lost)).ok).toBe(false);
  });

  it("keeps the product on a sale, and refuses one that names a missing product", () => {
    const original = demoData(TODAY, NOW);
    const productId = "11111111-1111-4111-8111-111111111111";
    original.products = [
      {
        id: productId,
        shopId: original.shop!.id,
        name: "Unga",
        trackStock: true,
        openingStock: 10,
        createdAt: NOW.toISOString(),
      },
    ];
    const sale = original.records.find((r) => r.type === "sale")!;
    original.records = original.records.map((r) =>
      r === sale ? ({ ...sale, productId, quantity: 2 } as typeof sale) : r,
    );
    const restored = parseBackup(JSON.stringify(createBackup(original, NOW)));
    expect(restored.ok && restored.value.records.find((r) => r.id === sale.id)).toMatchObject({
      productId,
      quantity: 2,
    });
    original.products = [];
    expect(parseBackup(JSON.stringify(createBackup(original, NOW))).ok).toBe(false);
  });

  it("keeps a stock count, and refuses one for a missing product", () => {
    const original = demoData(TODAY, NOW);
    const productId = "11111111-1111-4111-8111-111111111111";
    original.products = [
      {
        id: productId,
        shopId: original.shop!.id,
        name: "Unga",
        trackStock: true,
        openingStock: 10,
        createdAt: NOW.toISOString(),
      },
    ];
    original.records = [
      ...original.records,
      {
        id: "22222222-2222-4222-8222-222222222222",
        shopId: original.shop!.id,
        type: "stockCount",
        businessDate: TODAY,
        createdAt: NOW.toISOString(),
        productId,
        counted: 7,
        difference: -3,
      },
    ];
    const restored = parseBackup(JSON.stringify(createBackup(original, NOW)));
    expect(restored.ok && restored.value.records.at(-1)).toMatchObject({
      counted: 7,
      difference: -3,
    });
    original.products = [];
    expect(parseBackup(JSON.stringify(createBackup(original, NOW))).ok).toBe(false);
  });

  it("keeps voided records and corrections", async () => {
    const ledger = createLedger(createMemoryStore(), () => NOW);
    await ledger.createShop({ name: "Duka", location: "", openingCash: "0" });
    const sale = await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Mkate",
      total: 500,
      paidCash: 500,
      paidMobile: 0,
    });
    if (!sale.ok) throw new Error();
    await ledger.correctRecord(
      sale.value.id,
      {
        type: "sale",
        businessDate: TODAY,
        description: "Mkate",
        total: 600,
        paidCash: 600,
        paidMobile: 0,
      },
      "Bei",
    );
    const restored = parseBackup(JSON.stringify(createBackup(ledger.getData(), NOW)));
    if (!restored.ok) throw new Error();
    expect(restored.value.records).toHaveLength(2);
    expect(restored.value.records.filter((r) => r.voidedAt)).toHaveLength(1);
  });

  it.each([
    ["not JSON", "hello"],
    ["empty object", "{}"],
    ["another app's file", JSON.stringify({ format: "other", version: 1 })],
  ])("rejects %s", (_name, text) => {
    expect(parseBackup(text)).toEqual({ ok: false, error: "invalid" });
  });

  const valid = () => createBackup(demoData(TODAY, NOW), NOW);

  it("rejects a newer backup version", () => {
    expect(parseBackup(JSON.stringify({ ...valid(), version: 2 })).ok).toBe(false);
  });

  it("rejects fractional or negative amounts", () => {
    const b = valid();
    const first = b.records.find((r) => r.type === "sale")!;
    const bad = { ...b, records: b.records.map((r) => (r === first ? { ...r, total: 10.5 } : r)) };
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
  });

  it("rejects records that refer to missing customers or another shop", () => {
    const b = valid();
    const noCustomers = { ...b, customers: [] };
    expect(parseBackup(JSON.stringify(noCustomers)).ok).toBe(false);
    const otherShop = { ...b, records: b.records.map((r) => ({ ...r, shopId: "other" })) };
    expect(parseBackup(JSON.stringify(otherShop)).ok).toBe(false);
  });

  it("rejects a file without a shop", () => {
    expect(() => createBackup(emptyData())).toThrow();
  });

  it("names the file after the shop and date", () => {
    expect(backupFileName("Duka la Mama Fatma", TODAY)).toBe(
      "dukaledger-duka-la-mama-fatma-2026-12-07.json",
    );
    expect(backupFileName("!!!", TODAY)).toBe("dukaledger-duka-2026-12-07.json");
  });
});
