# Units and suppliers

**Goal:** products say what they are counted in (kilo, packet), and the shop can buy stock on credit from a supplier and see what it still owes.

**Builds on:** [10-products.md](10-products.md), [11-stock-follow-ups.md](11-stock-follow-ups.md) · **Records and money rules:** [01-data-model.md](01-data-model.md) · **Sync:** [04-sync.md](04-sync.md)

## Decisions (10 December 2026)

### Units

- **A unit is a label, not a measure.** A product has an optional `unit`: free text up to 20 characters ("kilo", "pakiti", "lita"). It is shown after quantities and stock ("Zilizobaki: 9 kilo"). Quantities stay whole numbers: a shop that sells half kilos counts in a smaller unit. No conversions, no fractions.
- **Suggestions.** The product form offers common units as tap-to-fill chips: kilo, pakiti, lita, kipande, dazeni, katoni. Any other text may be typed.
- **Edited and synced like the other product fields** (the whole product travels; a field left out is cleared).

### Suppliers

- **A supplier is edited like a customer:** `name` (required, up to 200 characters), `phone` (optional), `createdAt`; never deleted; syncs the same way (last change wins, a version on each). Owners and managers add and change suppliers; employees do not see them.
- **Buying on credit.** A stock purchase (an expense in the `stock` category) may carry `supplierId` and `owed`: how much of the `amount` was not paid yet (0 to `amount`). `amount` stays the whole bill. The money that left the drawer or mobile account is `amount − owed`, from `method`. `owed` above 0 needs a `supplierId`. Without them a purchase works as before.
- **Paying a supplier** is a new record type, `supplierPayment` (`supplierId`, `amount`, `method`), like a customer's repayment in reverse: money goes out and the debt goes down. It cannot be more than what is owed to that supplier.
- **What is owed to a supplier** = the sum of `owed` on its active stock purchases − the sum of its active payments. Worked out from records, never stored, like a customer's balance. Voided records do not count.
- **Profit is not changed.** The estimate and real profit still use the whole `amount` of expenses and the product costs; only the cash figures use the paid part.
- **Who:** owners and managers record purchases on credit and supplier payments. An employee's phone cannot send a purchase with a supplier or a `supplierPayment` (rejected with `role_not_allowed`).
- **Not in this part:** barcodes (they need the camera, so they wait for a real phone), supplier statements as PDF, price history per supplier, orders.

## Tasks

Do them in order. Each leaves the app working and tested.

### A. Units

- [x] **1. Server and sync: `unit`.** The field on `Product`, checked in the API and in sync (`unit_invalid`), in the JSON.
      _Check:_ tests: valid and invalid values, cleared with null, travels in sync, employee still cannot send.
      _Done:_ `unit` on `Product` (migration `shops/0006`), checked in `shops/products.py`, in the JSON and sync; tested in `tests/test_products.py`.
- [x] **2. Phone: store, edit and show it.** Type, backup, sync engine, the product form with suggestion chips, and the unit after quantities and stock on the list, picker and record details.
      _Check:_ unit tests for the check; in Chrome: set a unit, it shows after the stock and in the sale picker.
      _Done:_ `unit` on the phone's `Product`, in the form check (`unit_invalid`), backups and the sync engine; the form has the unit field with `COMMON_UNITS` chips; the unit shows after the stock on the list and picker and after the quantity in record details. Browser check: `npm run check:products`.
- [x] **3. Web: edit and show it.** The field in the product form; the unit after stock on the page and in the product choice.
      _Check:_ in Chrome: set a unit on the web, it shows on a linked phone.
      _Done:_ the unit field and chips in the web product form, the unit after the stock on the web page and in the product choice. Browser check: `npm run check:products-web`.

### B. Suppliers

- [x] **4. Server: suppliers.** The `Supplier` model, list/add/change in the API (owners and managers), sync like customers, the admin panel.
      _Check:_ tests: validation, who may do what, the shop's own suppliers only, sync both ways, an employee's phone is refused.
      _Done:_ `Supplier` in `shops/models.py` (migration `shops/0007`), `SuppliersView` and `SupplierView` (owners and managers), `suppliers` in the sync body and answer (an employee's phone sends none and is sent none); tested in `tests/test_suppliers.py`.
- [x] **5. Server: buying on credit and paying suppliers.** `supplierId` and `owed` on stock purchases, the `supplierPayment` record, what is owed worked out, the cash figures counting only the paid part.
      _Check:_ tests: the checks (unknown supplier, `owed` above the amount, payment above what is owed), who may, voids, cash and summary figures, a story the phone repeats.
      _Done:_ `supplierId` and `owed` on stock purchases and the `supplierPayment` record (`ledger/rules.py`, migration `ledger/0006`): `unknown_supplier`, `owed_invalid`, `exceeds_owed` (accepted from a phone, like a repayment over a balance), `supplier_needs_stock_purchase`; owners and managers only in the API and in sync; `supplier_balances`; `money_movement` counts only the paid part of a purchase and a payment leaves the drawer; the closing's cash breakdown puts supplier payments on its "expenses" line (so no new field); the summary has `suppliersOwed`; backup import brings suppliers; records can be listed by `supplierId`. Tested in `tests/test_supplier_credit.py`.
      _The story the phone repeats (task 7):_ purchase of 40,000 with 30,000 owed paid in cash, then a 5,000 payment by mobile: cash out 10,000, mobile out 5,000, stock purchases 40,000, owed 25,000, expected cash 40,000 from a 50,000 start.
- [x] **6. Phone: storing suppliers.** The type, IndexedDB, the ledger service, backups and the sync engine.
  - _Done:_ `Supplier` type; IndexedDB v3 `suppliers` store; `addSupplier`/`updateSupplier`; backups carry suppliers (older files restore with none); sync sends and receives suppliers (employees neither send nor get them; old links reread once). Tests: ledger-service, backup, engine.
    _Check:_ unit tests: saved suppliers survive reopening and a backup restore, and travel through sync.
- [x] **7. Phone: the records and the money rules.** `supplierId` and `owed` on purchases, `supplierPayment`, validation, what is owed, cash and summary figures.
  - _Done:_ `supplierId`/`owed` on stock purchases and the `supplierPayment` record (types, backup schema, validation: `unknown_supplier`, `owed_invalid`, `exceeds_owed`, `supplier_needs_stock_purchase`); `supplierBalance(s)`; `moneyMovement` counts only the paid part and a payment leaves its account; the cash breakdown puts payments on the expenses line; describe/details/icon/filter and Swahili texts. Tests repeat the server's story (owed 25,000, expected cash 40,000). Screens come in task 8.
    _Check:_ unit tests with the same story as the server's.
- [x] **8. Phone: the screens.** A suppliers list and detail (what is owed, a statement), the purchase form's "not paid yet" part with a supplier picker, and a "Lipa msambazaji" form.
  - _Done:_ Settings → Wasambazaji (hidden from employees); the list with the total owed, search, add and a Lipa button per supplier; the supplier page with what is owed, the statement (purchases and payments) and a pay bar; the stock purchase form has a supplier picker (with quick add) and "Bado hujalipa"; the "Lipa msambazaji" form (pay-all shortcut, correctable). Browser check: `npm run check:suppliers` (buy 40,000 with 30,000 owed, pay 5,000 by mobile, owed 25,000, expected cash 40,000, server agrees).
    _Check:_ in Chrome: buy on credit, see what is owed, pay part, see it go down, and the cash figure follows.
- [x] **9. Web: suppliers.** A suppliers page and the same forms, and what is owed to suppliers on the overview.
      _Check:_ in Chrome: a credit purchase on the web shows on a linked phone, and the figures match.
      _Done:_ Wasambazaji in the web menu (owners and managers), the page with the total owed, add, change and a Lipa button per supplier; the record form has the supplier and "Bado hujalipa" on stock purchases and a supplier payment type; supplier names show in the records list; the overview shows what is owed to suppliers. Browser check: `npm run check:suppliers-web` (credit purchase and payment on the web, the same 25,000 and expected cash 40,000 on a linked phone; an employee has no page).

## Later

Barcodes; fractions and unit conversions; supplier statements to share; orders to suppliers; branches ([03-backend.md](03-backend.md#later)).
