# Overview

The whole system, the order of work and where we are. The product, pilot plan and design rules are in the [README](../README.md).

## Parts

| Part              | What it is                                          | Plan                                                   |
| ----------------- | --------------------------------------------------- | ------------------------------------------------------ |
| Data model        | Records and money rules shared by all parts         | [01-data-model.md](01-data-model.md)                   |
| Design standards  | Interface and code rules for mobile and web         | [08-design-standards.md](08-design-standards.md)       |
| Mobile pilot      | Offline counter app (PWA)                           | [02-mobile-pilot.md](02-mobile-pilot.md)               |
| Backend           | Django API and database                             | [03-backend.md](03-backend.md)                         |
| Sync              | Two-way exchange between phones and backend         | [04-sync.md](04-sync.md)                               |
| Web system        | Owner, manager and employee screens                 | [05-web-dashboard.md](05-web-dashboard.md)             |
| Admin & packages  | Platform staff manage shops, packages and features  | [06-admin-packages.md](06-admin-packages.md)           |
| AI model          | Swahili entry assistant                             | [07-ai-model.md](07-ai-model.md)                       |
| Pilot             | Pass mark and progress of the pilot shops           | [09-pilot.md](09-pilot.md)                             |
| Products & stock  | Product list, selling by product, stock on hand     | [10-products.md](10-products.md)                       |
| Stock follow-ups  | Low-stock warnings, counting the shelf, real profit | [11-stock-follow-ups.md](11-stock-follow-ups.md)       |
| Units & suppliers | Product units, buying on credit, paying suppliers   | [12-units-and-suppliers.md](12-units-and-suppliers.md) |
| Barcodes          | Scan or type a code to find a product               | [13-barcodes.md](13-barcodes.md)                       |

## Order of work

| Step | Work                                  | Starts when                     | Status                                                                                                     |
| ---- | ------------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1    | Data model                            | Now                             | Done                                                                                                       |
| 2    | Mobile pilot                          | Data model is agreed            | Built; task 2 (real phone) and 13 (practice day) remain                                                    |
| 3    | Backend and web system                | December 2026, before the pilot | Built: [03-backend.md](03-backend.md), [05-web-dashboard.md](05-web-dashboard.md); needs hosting           |
| 4    | Shop visits and pilot with real shops | Visits now; pilot after step 2  | Plan: [09-pilot.md](09-pilot.md); visits and the pilot not started                                         |
| 5    | Sync between phones and backend       | Backend stores records          | Built: [04-sync.md](04-sync.md); needs hosting to try on real phones                                       |
| 6    | Admin packages and payments           | Before charging through the app | Built: [06-admin-packages.md](06-admin-packages.md); package contents and prices wait for the pilot        |
| 7    | AI model                              | Ledger is in daily use          | Built: [07-ai-model.md](07-ai-model.md); the model (task 6) is last, after everything else                 |
| 8    | Products & stock                      | Ledger is in daily use          | Built: [10-products.md](10-products.md); all 7 tasks done, needs a real shop to try it                     |
| 9    | Stock follow-ups                      | Products & stock is built       | Built: [11-stock-follow-ups.md](11-stock-follow-ups.md); all 8 tasks done; AI model stays last             |
| 10   | Units and suppliers                   | Stock follow-ups are built      | Built: [12-units-and-suppliers.md](12-units-and-suppliers.md); all 9 tasks done; AI model stays last       |
| 11   | Barcodes                              | Units and suppliers are built   | Built: [13-barcodes.md](13-barcodes.md); all 4 tasks done (camera needs a real phone); AI model stays last |

The backend and web system were moved ahead of the pilot on 9 December 2026, so that employees and owners can also work from a computer.

During the pilot, any payment is collected by hand.

## How we work

1. Only the next part is planned in detail. Outlines are expanded when their turn comes.
2. One task at a time: build it, test it, tick it off.
3. If a decision changes, update the file in the same piece of work.

## Repositories (proposed)

A GitHub organisation holding:

| Repository       | Contents                                  | When   |
| ---------------- | ----------------------------------------- | ------ |
| `dukaft`         | Mobile app and web dashboard (this code)  | Exists |
| `dukaft-backend` | API, sync and Django admin                | Step 4 |
| `dukaft-ai`      | Test sentences, evaluation, model scripts | Step 7 |

This repository is connected to Lovable. Check Lovable's guidance before transferring or renaming it, because that can break the connection.

Real shop data, customer sentences and secrets are never committed to any repository.

## Open decisions

- [x] Pilot pass mark: of 10 shops, 5 record on most days in week four and 3 pay. How it is counted: [09-pilot.md](09-pilot.md) (9 December 2026).
- [x] Play Store app, or is installing from the browser enough? Installing from the browser, for the pilot; the Play Store is decided after it (9 December 2026).
- [x] Show profit in the pilot? Yes, as an estimate from the shop's margin: [01-data-model.md](01-data-model.md#profit) (9 December 2026).
- [x] Does the app need a PIN on a shared phone? Yes, optional, set in Settings: [02-mobile-pilot.md](02-mobile-pilot.md#pin-on-a-shared-phone) (9 December 2026).
