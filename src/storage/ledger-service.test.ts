import { describe, expect, it } from "vitest";
import { customerBalance, supplierBalance } from "@/domain/ledger";
import { stockLevels } from "@/domain/stock";
import { createLedger, normalisePhone } from "./ledger-service";
import { createMemoryStore } from "./store";

const NOW = new Date("2026-12-07T10:00:00Z"); // 13:00 in Zanzibar
const TODAY = "2026-12-07";

async function setup() {
  const store = createMemoryStore();
  const ledger = createLedger(store, () => NOW);
  const shop = await ledger.createShop({
    name: " Duka la Mama ",
    location: "Unguja",
    openingCash: "50,000",
  });
  if (!shop.ok) throw new Error(shop.error);
  return { store, ledger };
}

describe("ledger service", () => {
  it("creates the shop with opening cash dated today", async () => {
    const { ledger } = await setup();
    expect(ledger.getData().shop).toMatchObject({
      name: "Duka la Mama",
      openingCash: 50000,
      openingDate: TODAY,
    });
  });

  it("rejects a shop without a name or with a bad opening amount", async () => {
    const ledger = createLedger(createMemoryStore(), () => NOW);
    expect(await ledger.createShop({ name: " ", location: "", openingCash: "0" })).toEqual({
      ok: false,
      error: "name_required",
    });
    expect(await ledger.createShop({ name: "Duka", location: "", openingCash: "abc" })).toEqual({
      ok: false,
      error: "opening_cash_invalid",
    });
  });

  it("sets, keeps and clears the shop's margin", async () => {
    const { ledger } = await setup();
    expect(await ledger.updateShop({ name: "Duka", location: "", margin: 95 })).toEqual({
      ok: false,
      error: "margin_invalid",
    });
    await ledger.updateShop({ name: "Duka", location: "", margin: 20 });
    expect(ledger.getData().shop!.margin).toBe(20);
    await ledger.updateShop({ name: "Duka Jipya", location: "" });
    expect(ledger.getData().shop!.margin).toBe(20);
    await ledger.updateShop({ name: "Duka Jipya", location: "", margin: null });
    expect("margin" in ledger.getData().shop!).toBe(false);
  });

  it("adds and changes suppliers, and they are there after reopening", async () => {
    const { store, ledger } = await setup();
    const made = await ledger.addSupplier({ name: " Bakhresa ", phone: "0712 345 678" });
    if (!made.ok) throw new Error("not saved");
    expect(made.value.name).toBe("Bakhresa");
    expect(await ledger.addSupplier({ name: " ", phone: "" })).toMatchObject({ ok: false });
    await ledger.updateSupplier(made.value.id, { name: "Bakhresa Ltd", phone: "" });
    expect(ledger.getData().suppliers[0]!.name).toBe("Bakhresa Ltd");
    const reopened = createLedger(store, () => NOW);
    await reopened.load();
    expect(reopened.getData().suppliers).toEqual(ledger.getData().suppliers);
  });

  it("buys on credit, pays the supplier, and refuses to pay more than is owed", async () => {
    const { ledger } = await setup();
    const made = await ledger.addSupplier({ name: "Bakhresa", phone: "" });
    if (!made.ok) throw new Error("not saved");
    const supplierId = made.value.id;
    const bought = await ledger.addRecord({
      type: "expense",
      businessDate: TODAY,
      description: "Unga",
      amount: 40000,
      method: "cash",
      category: "stock",
      supplierId,
      owed: 30000,
    });
    expect(bought.ok).toBe(true);
    const over = await ledger.addRecord({
      type: "supplierPayment",
      businessDate: TODAY,
      supplierId,
      amount: 30001,
      method: "mobile",
    });
    expect(over).toEqual({ ok: false, error: ["exceeds_owed"] });
    const paid = await ledger.addRecord({
      type: "supplierPayment",
      businessDate: TODAY,
      supplierId,
      amount: 5000,
      method: "mobile",
    });
    expect(paid.ok).toBe(true);
    expect(supplierBalance(ledger.getData().records, supplierId)).toBe(25000);
    expect(
      await ledger.addRecord({
        type: "supplierPayment",
        businessDate: TODAY,
        supplierId: "missing",
        amount: 1,
        method: "cash",
      }),
    ).toEqual({ ok: false, error: ["unknown_supplier"] });
  });

  it("adds, changes and archives products, and they are there after reopening", async () => {
    const { store, ledger } = await setup();
    const bad = await ledger.addProduct({
      name: "",
      price: "x",
      cost: "",
      trackStock: false,
      openingStock: "",
    });
    expect(bad).toEqual({ ok: false, error: ["name_required", "price_invalid"] });
    const made = await ledger.addProduct({
      name: "Unga",
      price: "2500",
      cost: "2000",
      trackStock: true,
      openingStock: "10",
    });
    if (!made.ok) throw new Error("not saved");
    expect(made.value).toMatchObject({ name: "Unga", price: 2500, cost: 2000, openingStock: 10 });

    // A change keeps the id and the time; empty price and cost are cleared.
    const changed = await ledger.updateProduct(made.value.id, {
      name: "Unga wa ngano",
      price: "2600",
      cost: "",
      trackStock: true,
      openingStock: "12",
    });
    if (!changed.ok) throw new Error("not changed");
    expect(changed.value.id).toBe(made.value.id);
    expect(changed.value.createdAt).toBe(made.value.createdAt);
    expect("cost" in changed.value).toBe(false);
    expect(
      await ledger.updateProduct("nope", {
        name: "x",
        price: "",
        cost: "",
        trackStock: false,
        openingStock: "",
      }),
    ).toEqual({ ok: false, error: ["not_found"] });

    await ledger.setProductArchived(made.value.id, true);
    const archived = ledger.getData().products[0]!;
    expect(archived.archivedAt).toBeTruthy();
    // Changing an archived product does not bring it back.
    await ledger.updateProduct(made.value.id, {
      name: "Unga wa ngano",
      price: "2600",
      cost: "",
      trackStock: true,
      openingStock: "12",
    });
    expect(ledger.getData().products[0]!.archivedAt).toBe(archived.archivedAt);

    const reopened = createLedger(store, () => NOW);
    await reopened.load();
    expect(reopened.getData().products).toEqual(ledger.getData().products);

    await ledger.setProductArchived(made.value.id, false);
    expect(ledger.getData().products[0]!.archivedAt).toBeUndefined();
  });

  it("keeps a barcode, refuses one that is taken, and an edit that leaves it out keeps it", async () => {
    const { store, ledger } = await setup();
    const form = { price: "", cost: "", trackStock: false, openingStock: "" };
    const first = await ledger.addProduct({ ...form, name: "Sukari", barcode: "111222" });
    if (!first.ok) throw new Error("not saved");
    expect(await ledger.addProduct({ ...form, name: "Unga", barcode: " 111222 " })).toEqual({
      ok: false,
      error: ["barcode_taken"],
    });
    const second = await ledger.addProduct({ ...form, name: "Unga", barcode: "333444" });
    if (!second.ok) throw new Error("not saved");
    expect(
      await ledger.updateProduct(second.value.id, { ...form, name: "Unga", barcode: "111222" }),
    ).toEqual({
      ok: false,
      error: ["barcode_taken"],
    });
    // the holder itself may be saved again, and a form without a barcode field keeps it
    const kept = await ledger.updateProduct(first.value.id, { ...form, name: "Sukari 2" });
    expect(kept.ok && kept.value.barcode).toBe("111222");
    // an archived product frees its code
    await ledger.setProductArchived(first.value.id, true);
    const reuse = await ledger.updateProduct(second.value.id, {
      ...form,
      name: "Unga",
      barcode: "111222",
    });
    expect(reuse.ok && reuse.value.barcode).toBe("111222");
    // clearing with an empty string
    const cleared = await ledger.updateProduct(second.value.id, {
      ...form,
      name: "Unga",
      barcode: "",
    });
    expect(cleared.ok && "barcode" in cleared.value).toBe(false);
    const reopened = createLedger(store, () => NOW);
    await reopened.load();
    expect(reopened.getData().products).toEqual(ledger.getData().products);
  });

  it("saves records so they are there after reopening", async () => {
    const { store, ledger } = await setup();
    await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Mkate",
      total: 500,
      paidCash: 500,
      paidMobile: 0,
    });
    const reopened = createLedger(store, () => NOW);
    await reopened.load();
    expect(reopened.getData().records).toHaveLength(1);
    expect(reopened.getData().shop?.name).toBe("Duka la Mama");
  });

  it("does not save a record that fails validation", async () => {
    const { store, ledger } = await setup();
    const result = await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Mkate",
      total: 500,
      paidCash: 0,
      paidMobile: 0,
    });
    expect(result).toEqual({ ok: false, error: ["credit_needs_customer"] });
    expect((await store.load()).records).toHaveLength(0);
  });

  it("handles a credit sale, partial repayment and full repayment", async () => {
    const { ledger } = await setup();
    const c = await ledger.addCustomer({ name: "Juma", phone: "" });
    if (!c.ok) throw new Error();
    const id = c.value.id;
    await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Mchele",
      total: 18500,
      paidCash: 0,
      paidMobile: 0,
      customerId: id,
    });
    await ledger.addRecord({
      type: "repayment",
      businessDate: TODAY,
      customerId: id,
      amount: 3000,
      method: "cash",
    });
    expect(customerBalance(ledger.getData().records, id)).toBe(15500);
    const tooMuch = await ledger.addRecord({
      type: "repayment",
      businessDate: TODAY,
      customerId: id,
      amount: 15501,
      method: "cash",
    });
    expect(tooMuch.ok).toBe(false);
    await ledger.addRecord({
      type: "repayment",
      businessDate: TODAY,
      customerId: id,
      amount: 15500,
      method: "mobile",
    });
    expect(customerBalance(ledger.getData().records, id)).toBe(0);
  });

  it("corrects a record by voiding it and saving the replacement together", async () => {
    const { store, ledger } = await setup();
    const sale = await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Sukari",
      total: 32000,
      paidCash: 32000,
      paidMobile: 0,
    });
    if (!sale.ok) throw new Error();
    const fixed = await ledger.correctRecord(
      sale.value.id,
      {
        type: "sale",
        businessDate: TODAY,
        description: "Sukari",
        total: 3200,
        paidCash: 3200,
        paidMobile: 0,
      },
      "Sifuri moja zaidi",
    );
    if (!fixed.ok) throw new Error(String(fixed.error));
    const saved = (await store.load()).records;
    expect(saved).toHaveLength(2);
    expect(saved.find((r) => r.id === sale.value.id)).toMatchObject({
      voidReason: "Sifuri moja zaidi",
    });
    expect(fixed.value.replacesId).toBe(sale.value.id);
    // Cannot correct the same record twice.
    const again = await ledger.correctRecord(
      sale.value.id,
      { type: "sale", businessDate: TODAY, description: "x", total: 1, paidCash: 1, paidMobile: 0 },
      "x",
    );
    expect(again).toEqual({ ok: false, error: "already_voided" });
  });

  it("lets a corrected repayment use the balance the original used", async () => {
    const { ledger } = await setup();
    const c = await ledger.addCustomer({ name: "Ali", phone: "" });
    if (!c.ok) throw new Error();
    await ledger.addRecord({
      type: "openingDebt",
      businessDate: TODAY,
      customerId: c.value.id,
      amount: 5000,
    });
    const pay = await ledger.addRecord({
      type: "repayment",
      businessDate: TODAY,
      customerId: c.value.id,
      amount: 4000,
      method: "cash",
    });
    if (!pay.ok) throw new Error();
    const fixed = await ledger.correctRecord(
      pay.value.id,
      {
        type: "repayment",
        businessDate: TODAY,
        customerId: c.value.id,
        amount: 5000,
        method: "cash",
      },
      "Alilipa yote",
    );
    expect(fixed.ok).toBe(true);
  });

  it("keeps a failed correction from voiding the original", async () => {
    const { ledger } = await setup();
    const sale = await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Soda",
      total: 1000,
      paidCash: 1000,
      paidMobile: 0,
    });
    if (!sale.ok) throw new Error();
    const bad = await ledger.correctRecord(
      sale.value.id,
      {
        type: "sale",
        businessDate: "2026-12-09",
        description: "Soda",
        total: 1000,
        paidCash: 1000,
        paidMobile: 0,
      },
      "x",
    );
    expect(bad).toEqual({ ok: false, error: ["date_future"] });
    expect(ledger.getData().records[0]!.voidedAt).toBeUndefined();
  });

  it("checks customer names and phone numbers", async () => {
    const { ledger } = await setup();
    expect((await ledger.addCustomer({ name: "Bi Zainab", phone: "0777 123 456" })).ok).toBe(true);
    expect(await ledger.addCustomer({ name: "bi  zainab", phone: "" })).toEqual({
      ok: false,
      error: "duplicate_name",
    });
    expect(await ledger.addCustomer({ name: "Haji", phone: "12" })).toEqual({
      ok: false,
      error: "phone_invalid",
    });
    expect(await ledger.addCustomer({ name: "", phone: "" })).toEqual({
      ok: false,
      error: "name_required",
    });
  });

  it("removes a phone number when it is cleared", async () => {
    const { ledger } = await setup();
    const c = await ledger.addCustomer({ name: "Ali", phone: "0712345678" });
    if (!c.ok) throw new Error();
    const updated = await ledger.updateCustomer(c.value.id, { name: "Ali Juma", phone: "" });
    expect(updated.ok && updated.value).toEqual(
      expect.not.objectContaining({ phone: expect.anything() }),
    );
  });
});

describe("normalisePhone", () => {
  it.each([
    ["0777 123 456", "0777123456"],
    ["+255 777-123-456", "+255777123456"],
  ])("accepts %s", (input, out) => expect(normalisePhone(input)).toBe(out));
  it.each(["123", "abc", "0777 12a 456", "+255 777 123 456 789 012"])("rejects %s", (input) =>
    expect(normalisePhone(input)).toBeNull(),
  );
  it("saves server changes, but a record voided on the phone stays voided", async () => {
    const { store, ledger } = await setup();
    const added = await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Mkate",
      total: 500,
      paidCash: 500,
      paidMobile: 0,
    });
    if (!added.ok) throw new Error();
    await ledger.voidRecord(added.value.id, "Kosa");
    const shopId = ledger.getData().shop!.id;
    const other = { ...added.value, id: "b4c1e0de-0000-4000-8000-000000000001", total: 900 };
    await ledger.applyServerChanges({
      customers: [{ id: "c1", shopId, name: "Asha", createdAt: NOW.toISOString() }],
      records: [added.value, other],
    });
    const saved = await store.load();
    expect(saved.records.find((r) => r.id === added.value.id)!.voidedAt).toBeDefined();
    expect(saved.records).toHaveLength(2);
    expect(saved.customers.map((c) => c.name)).toEqual(["Asha"]);
    expect(ledger.getData().records).toHaveLength(2);
  });

  it("works out a count's difference, and a corrected count against the stock without the wrong one", async () => {
    const { ledger } = await setup();
    const made = await ledger.addProduct({
      name: "Sukari",
      price: "",
      cost: "",
      trackStock: true,
      openingStock: "10",
    });
    if (!made.ok) throw new Error("product");
    const productId = made.value.id;
    await ledger.addRecord({
      type: "sale",
      businessDate: TODAY,
      description: "Sukari",
      total: 12000,
      paidCash: 12000,
      paidMobile: 0,
      productId,
      quantity: 4,
    });
    const first = await ledger.addRecord({
      type: "stockCount",
      businessDate: TODAY,
      productId,
      counted: 5,
    });
    expect(first.ok && first.value).toMatchObject({ counted: 5, difference: -1 });
    if (!first.ok) throw new Error("count");
    const fixed = await ledger.correctRecord(
      first.value.id,
      { type: "stockCount", businessDate: TODAY, productId, counted: 8 },
      "nilihesabu vibaya",
    );
    expect(fixed.ok && fixed.value).toMatchObject({ counted: 8, difference: 2 }); // 8 against 6
    const levels = stockLevels(ledger.getData().products, ledger.getData().records);
    expect(levels.get(productId)).toBe(8);
  });

  it("refuses to count a product that does not track stock", async () => {
    const { ledger } = await setup();
    const made = await ledger.addProduct({
      name: "Mifuko",
      price: "",
      cost: "",
      trackStock: false,
      openingStock: "",
    });
    if (!made.ok) throw new Error("product");
    const result = await ledger.addRecord({
      type: "stockCount",
      businessDate: TODAY,
      productId: made.value.id,
      counted: 3,
    });
    expect(result).toEqual({ ok: false, error: ["product_not_tracked"] });
  });
});
