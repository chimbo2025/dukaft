# Stock follow-ups: low-stock warnings, counting the shelf, real profit

**Goal:** the shopkeeper is warned before a product runs out, can fix a wrong stock figure by counting the shelf, and sees real profit for what was sold from the product list.

**Builds on:** [10-products.md](10-products.md) (products, quantities, stock on hand) · **Records and money rules:** [01-data-model.md](01-data-model.md) · **Sync:** [04-sync.md](04-sync.md)

## Decisions (10 December 2026)

- **Low-stock level.** A product has an optional `lowStockAt` (a whole number from 0 to 1,000,000). It only matters when `trackStock` is on. A product is _low_ when its stock on hand is at or below its level. No level, no warning. It is edited and synced like the other product fields (the whole product travels; a field left out is cleared).
- **Where warnings show.** A "Imebaki kidogo" mark on the product on the phone's list and picker and on the web's page, and a count of low products at the top of the phone's product list and the web's product page. No notifications and no new home card yet.
- **Counting the shelf is a new record type, `stockCount`** (`productId`, `counted`, `difference`). `counted` is the number found on the shelf (0 or more). `difference` is `counted` minus the stock on hand at that moment, worked out by the one saving it (phone or server) like the closing's `expectedCash`, and kept so the record says what it changed. It can be negative.
- **Stock on hand becomes** `openingStock` + bought − sold + the sum of the `difference` of active counts. Voiding a count undoes it. Because it adds differences, the order records arrive in does not matter.
- **Who counts:** owners and managers. An employee's count is rejected with `role_not_allowed`. A count of a product that does not track stock is refused. A count may be on any business date up to today, like other records.
- **Counts are never edited.** A wrong count is voided and a corrected one replaces it, like every record.
- **Real profit** for one sale that names a product: `total − cost × quantity`, using the product's cost _now_ (cost is not copied onto the record). Only sales of products that have a cost count, and the screens say how many sales were left out. It is shown next to the margin estimate, not instead of it: the estimate still covers every sale ([01-data-model.md](01-data-model.md#profit)).
- **Not in this part:** units (kilo, packet), suppliers, barcodes, alerts outside the app.

## Tasks

Do them in order. Each leaves the app working and tested.

### A. Low-stock warnings

- [x] **1. Server and sync: `lowStockAt`.** The field on `Product`, checked in the API and in sync (`low_stock_invalid`), in the product JSON.
      _Check:_ tests: valid and invalid values, cleared with null, travels in sync, employee still cannot send.
      _Done:_ `low_stock_at` on `Product` (migration `shops/0005`), `lowStockAt` in `shops/products.py`, the JSON and sync; tested in `tests/test_products.py`.
- [x] **2. Phone: store, edit and show it.** Type, IndexedDB, backup, sync engine, the product form, and the "low" mark and count on the list and picker.
      _Check:_ unit tests for "is low" (at the level, below, no level, not tracking); in Chrome: set a level, sell down to it, the mark appears.
      _Done:_ `lowStockAt` on the phone's `Product`, in the form check, backups and the sync engine; `isLowStock` in `src/domain/stock.ts`; the "Zinaisha" mark and count on the product list and picker. Browser check: `npm run check:products`.
- [x] **3. Web: edit and show it.** The field in the product form; the mark and count on the web's product page.
      _Check:_ in Chrome: set a level on the web, it shows on a linked phone.
      _Done:_ the level in the web product form, the "Zinaisha" mark and count on the web page (from the server's `stock`). Browser check: `npm run check:products-web`.

### B. Counting the shelf

- [x] **4. Server: the `stockCount` record.** The type, its checks (product of the shop, tracks stock, `counted` ≥ 0, `difference` worked out by the server), owners and managers only, in sync and backup import, and stock on hand adding the differences.
      _Check:_ tests: the checks, who may count, voided counts do not count, stock after a count, parity story with the phone.
      _Done:_ `stockCount` in `ledger/models.py` (columns `counted`, `difference`; migration `ledger/0005`), parsed in `ledger/rules.py` (`unknown_product`, `count_invalid`), `product_not_tracked` and the difference worked out in `ledger/api.py`, role and tracking checks in sync, and the differences in `ledger/stock.py`; tested in `tests/test_stock_counts.py`.
- [x] **5. Phone: the `stockCount` record.** Type, validation, backup schema, ledger service, stock on hand with differences, the record in lists and details.
      _Check:_ unit tests with the same story as the server's.
      _Done:_ `StockCount` in `src/domain/records.ts`, its checks in `src/domain/validation.ts` (`count_invalid`, `product_not_tracked`), the difference worked out by the ledger service (a corrected count is compared with the stock once the wrong one is voided), differences in `src/domain/stock.ts`, backups, and the record in lists and details. The screen to make one is task 6.
- [x] **6. Phone and web: count the shelf.** A "Hesabu rafu" screen: pick a product, type the number found, see the difference before saving. Web form for the same.
      _Check:_ in Chrome: count a product, stock shows the counted number, a later sale lowers it, voiding the count restores the old figure.
      _Done:_ `CountForm` on the phone (`/add?type=count`, reached from "Hesabu rafu" on the product list; shows what is expected and the difference before saving; owners and managers only) and a "Hesabu ya rafu" type in the web's record form. Corrections work like other records. Browser check: `npm run check:stock-count`.

### C. Real profit

- [x] **7. Work out real profit.** `realProfit(records, products)` on the phone and the same on the server: profit, and how many sales were left out.
      _Check:_ unit tests (cost set, no cost, voided sale, product without cost, archived product); the server and the phone give the same figure.
      _Done:_ `realProfit` in `src/domain/real-profit.ts` and `real_profit` in `ledger/rules.py`, returning the profit, how many sales were counted and left out, and what the counted sales brought in; both tested with the same story. Showing it is task 8.
- [x] **8. Show it.** On the phone's reports and the web's overview, under the estimate, with the left-out count in words.
      _Check:_ in Chrome: sales of products with a cost give a real figure; the estimate is unchanged.
      _Done:_ a "Faida halisi" box under the estimate on the phone's reports (last 7 or 30 days) and the web overview (the summary's `realProfit`), with how many sales it covers and how many were left out. Browser check: `npm run check:real-profit`.

## Later

Units (kilo, packet); suppliers and wholesaler bills; barcodes; copying the cost onto the sale so a later cost change does not change old profit ([03-backend.md](03-backend.md#later)).
