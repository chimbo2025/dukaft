# Barcodes

**Goal:** a product can carry a barcode, and the counter finds it by scanning (phone camera) or typing/keying a code (a handheld scanner types it like a keyboard), so a sale takes one scan instead of searching the list.

**Builds on:** [10-products.md](10-products.md), [12-units-and-suppliers.md](12-units-and-suppliers.md) · **Records and money rules:** [01-data-model.md](01-data-model.md) · **Sync:** [04-sync.md](04-sync.md)

## Decisions (10 December 2026)

- **A barcode is a label on a product.** `Product.barcode`: optional text, 4 to 64 characters, digits and letters only (spaces trimmed). Nothing in the money rules changes; records still hold `productId`.
- **One product per code, per shop.** A code already used by another active product is refused (`barcode_taken`). Archived products keep theirs but do not block it.
- **Edited and synced like the other product fields:** the whole product travels, a field left out is cleared (`barcode_invalid` for a bad one).
- **Three ways to enter a code, one lookup.** (1) The phone camera, using the browser's `BarcodeDetector` where it exists (Chrome on Android); (2) a handheld scanner, which types the digits and presses Enter into a focused box; (3) typing by hand. All end in the same function: find the active product with this code.
- **Where it is used.** In the sale/stock picker a "Scan" button and a code box: a match picks the product, no match offers "Bidhaa mpya na msimbo huu" (new product with this code filled in). In the product form a "Scan" button fills the field.
- **Camera needs a secure page.** It works on `localhost` and on https. The typed and handheld ways work everywhere, so they are tested in the browser checks; the camera itself is tried on a real phone once there is hosting (see [02-mobile-pilot.md](02-mobile-pilot.md)). If the camera or `BarcodeDetector` is missing, the Scan button is hidden, never broken.
- **Who:** anyone who can sell may scan; owners and managers set barcodes on products (as for other product fields).
- **Not in this part:** printing barcodes, generating codes, scanning a product's code to receive stock in bulk, a bundled scanning library (we use the browser's own detector only).

## Tasks

- [x] **1. Server: `barcode`.** The field on `Product`, checks in the API and in sync (`barcode_invalid`, `barcode_taken`), in the JSON.
      _Check:_ tests: valid and invalid values, duplicate among active products, archived does not block, cleared with null, travels in sync.
      _Done:_ `barcode` on `Product` (migration `shops/0008`), checked in `shops/products.py` (`barcode_invalid`, `barcode_taken`), in the JSON and sync; tested in `tests/test_products.py`.
- [x] **2. Phone: store, edit and look up.** Type, backup, sync engine, form check, `findByBarcode`.
      _Check:_ unit tests: the checks, duplicate refused, lookup ignores archived, backup and sync carry it.
      _Done:_ `barcode` on `Product`, `checkProduct`, `findByBarcode`/`cleanBarcode` in `src/domain/products.ts`, `barcode_taken` in the ledger service (an edit that leaves the field out keeps the code), backup schema, sync key, Swahili error texts.
- [x] **3. Phone: screens.** Barcode field and Scan button in the product form; a code box and Scan button in the product picker; unknown code offers a new product.
      _Check:_ in Chrome: type a code in the box, the product is picked; unknown code offers a new product (camera tried later on a real phone).
      _Done:_ barcode field and Scan button in the product form (`/products?barcode=` opens a new product with the code filled in); "Tafuta kwa msimbo" box, Tafuta button and Scan button in the product picker (typed or handheld Enter, one lookup); unknown code says so and links to the new product. `ScanButton` in `src/features/add/BarcodeScanner.tsx` uses `BarcodeDetector` and is hidden without it. Browser check: `npm run check:barcodes` (camera not tried: needs a real phone).
- [x] **4. Web: edit and look up.** The field in the product form; a code box in the product choice.
      _Check:_ in Chrome: set a code on the web, it matches on a linked phone.
      _Done:_ the code field in the web product form and the code under the name on the page; "Tafuta kwa msimbo" box in the stock purchase/sale product choice (typed or handheld Enter). Browser check: `npm run check:barcodes-web` (code set on the web, a duplicate refused, found by typing, and found on a linked phone).

## Later

Printing labels; generating codes; receiving stock by scanning.
