# Products and stock

**Goal:** a shop keeps a list of what it sells, picks from it when selling, and sees how many of each it still has.

**Records and money rules:** [01-data-model.md](01-data-model.md) · **Sync:** [04-sync.md](04-sync.md)

## Decisions (9 December 2026)

- **A product is edited like a customer, not written like a record.** Fields: `name` (required, up to 200 characters), `price` (selling price in whole shillings, optional), `cost` (buying price in whole shillings, optional), `trackStock` (yes or no), `openingStock` (a whole number, the count when tracking started; 0 by default) and `archivedAt` (set when the product is hidden). It also has `id`, `shopId` and `createdAt` like a customer. Products are never deleted: archiving hides one from pickers and keeps the history.
- **Who may change the list:** owners and managers add, change and archive products. Employees see the list and use it when selling.
- **Products sync like customers:** the last change to arrive wins; the server stores a version on each product so phones pull only what changed. An employee's phone cannot send product changes (they are rejected with `role_not_allowed`).
- **Selling a product is optional.** A sale and a stock purchase (an expense in the `stock` category) may carry `productId` and `quantity` (a whole number of 1 or more). Without them they work exactly as before, so the shopkeeper can keep typing a name and a price. `productId` must be a product of the same shop.
- **Stock on hand** (only for products with `trackStock`) = `openingStock` + quantity bought on stock purchases − quantity sold on sales. Voided records do not count. It is worked out from records, never stored, like a balance. It can go below zero (the shopkeeper sold before recording the purchase); the screens show it as it is.
- **No new record types, no stock counts yet.** Fixing a wrong count means changing the opening stock, so counting the shelf and recording the difference is later.
- **Profit stays an estimate** ([01-data-model.md](01-data-model.md#profit)). `cost` is kept so a later version can work out real profit for sales that name a product.
- **Archived products** keep their stock figure and are still named in old records, but are not offered in pickers.

## Tasks

Do them in order. Each leaves the app working and tested.

- [x] **1. Server: products.** The `Product` model, its JSON, list/add/change/archive in the API, the admin panel.
      _Check:_ tests for validation, who may do what, the shop's own products only, and archiving.
      _Done:_ `Product` in `shops/models.py`, fields checked in `shops/products.py` (shared with sync), `ProductsView` and `ProductView`; tested in `tests/test_products.py`.
- [x] **2. Server: sync.** Products travel in sync, both ways, with the rules above.
      _Check:_ tests: a phone's product reaches the server and another phone; an employee's is rejected; the last change wins.
      _Done:_ `products` in the sync body and answer (`ledger/sync.py`); a phone sends the whole product, so a field it leaves out (price, cost, `archivedAt`) is cleared; a product sent again unchanged gets no new version. Tested in `tests/test_products.py`.
- [x] **3. Phone: storing products.** The type, IndexedDB, the ledger service, backups and the sync engine.
      _Check:_ unit tests: saved products survive reopening and a backup restore, and travel through sync.
      _Done:_ `Product` in `src/domain/records.ts`, checks in `src/domain/products.ts`, IndexedDB version 2 (a `products` store), `addProduct`, `updateProduct` and `setProductArchived` in the ledger service, `products` in backups (older backups restore with none) and in the sync engine (an employee's phone does not send them; a link made before products existed pulls everything once to get them).
- [x] **4. Phone: the product list.** A products screen (list, add, change, archive) reached from Settings.
      _Check:_ in Chrome at phone size: add a product, change it, archive it; it stays after a reload.
- [x] **5. Web: products.** A products page for owners and managers; employees see the list.
      _Check:_ in Chrome: add and change a product on the web and it shows on a linked phone.
- [x] **6. Selling and buying a product.** `productId` and `quantity` on sales and stock purchases: the server, the phone's forms (pick a product, quantity, price filled in) and the web's forms.
      _Check:_ tests for the checks (unknown product, quantity below 1); in Chrome: pick a product, the price fills, and the record keeps the product.
      _Done:_ `productId` and `quantity` on sales and stock-purchase expenses, both or neither (`quantity_required`, `quantity_invalid`, `unknown_product`, `product_needs_stock_purchase`), checked the same on the server (`ledger/rules.py`, also in sync and backup import, which now brings a backup's products) and the phone (`src/domain/validation.ts`). Phone forms have a product picker that fills the item and the price (cost for a purchase) × quantity until the amount is typed by hand; the web forms have a product list that does the same. Record details name the product. Browser check: `npm run check:products-sell`.
- [x] **7. Stock on hand.** Worked out from records, shown on the product list and in pickers, on the phone and the web.
      _Check:_ unit tests for the figure (bought, sold, voided, below zero); the server and the phone give the same figure.
      _Done:_ `src/domain/stock.ts` on the phone and `ledger/stock.py` on the server work out the same figure (opening + bought - sold, voided left out, can be negative); both have a test with the same story. The server adds `stock` to each product that tracks it in the products list; the phone works it out from its own records. Shown on the phone's product list and picker, and on the web's product page and product choice.

## Later

Counting the shelf and recording the difference; low-stock warnings; units (kilo, packet); real profit from `cost`; barcodes; suppliers ([03-backend.md](03-backend.md#later)).
