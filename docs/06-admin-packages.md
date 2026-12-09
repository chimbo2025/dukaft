# Admin and packages

**Status:** built 9 December 2026, after sync ([04-sync.md](04-sync.md)), before the pilot, so it is ready when shops start paying. Checked in Chrome on this computer (`npm run check:packages`). Package names, contents and prices are not decided yet: they are set in the admin panel later, from pilot results, without changing code.

**Users:** platform staff, in Django's admin panel (`/admin/`). Shop owners see their package and payments on the web and the phone.

## Requirements

- Packages, and the features and limits each includes
- Which package a shop has, until when, and the payments received
- Switch a feature on or off for a package
- The server decides what a shop may use; hiding a button is not enough
- A phone keeps its last known package while offline
- An expired package never blocks a shop from seeing or exporting its own records
- Every change platform staff make is in the admin log

## Decisions (9 December 2026)

- **Features are fixed in code, switched per package in the admin.** The server has to enforce each one, so a new feature needs code anyway. The features:

  | Feature       | What it allows                                                  | Without it                                                  |
  | ------------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
  | `sync`        | Phones send their records to the server                         | Phones still receive; what they send waits, with the reason |
  | `web_records` | Adding, voiding and correcting records and customers on the web | The web shows records but cannot change them                |
  | `staff`       | Managers and employees                                          | Only owners; people already added keep working              |
  | `reports`     | The overview totals, chart and top items on the web             | The overview says the package does not include it           |
  | `statements`  | Customer statements (printable debt history)                    | Balances still show; the statement says it is not included  |

  Limits: **staff** (managers and employees, not counting owners) and **phones** (linked phones). Empty means no limit. Reaching a limit stops adding one more; nothing already there is removed.

- **Never blocked:** reading records, customers and balances, closing the day, the cash position, importing and exporting a backup, and the phone itself, which works offline whatever the package.
- **One default package.** A shop with no current subscription is on it. Until prices are decided it includes every feature with no limits, so nothing changes for shops today. When a paid subscription ends the shop goes back to the default package.
- **Payments are recorded by hand** by platform staff, as the pilot collects money by hand: amount, date, how it was paid (cash, M-Pesa, Tigo Pesa, Airtel Money, HaloPesa, bank, other), reference, package and number of months. Saving a payment adds the subscription: from the day after the shop's last subscription ends, or from today if it has none. Mobile money paid straight to the app comes later and needs a host and a payment provider.
- **A payment entered by mistake is cancelled, not deleted**, with a reason; its subscription is cancelled with it. Payments cannot be edited.
- **Shop days:** a subscription covers whole days in shop time (Africa/Dar_es_Salaam), like records.
- **Owners see** their package, what it includes, when it ends and their payments, on the web (Settings) and on a linked phone (Settings). Managers and employees see only the package name. A warning shows from 7 days before the end.

## Tasks

- [x] **1. Server: packages, subscriptions, payments.** A `billing` app with the three models, the default package made by a migration, and the admin pages: payment entry that adds the subscription, cancelling a payment, shop list showing package and end date with an "ends within 7 days" filter.
      _Check:_ tests: a payment adds the right months after the last subscription; cancelling one cancels its subscription; a shop with no subscription is on the default package; payments cannot be changed in the admin; each change is in the admin log.
- [x] **2. Server: enforce features and limits.** Each feature and limit checked where it is used (records, customers, staff, sync, summary, statement); the package in the shop's details (`package` in `auth/me`, shop details and sync answers); `GET shops/<shop>/billing` for owners.
      _Check:_ tests: each feature switched off refuses its action with `feature_not_included` and leaves reading alone; the staff and phone limits stop the next one only; an expired subscription falls back to the default package; the phone receives while `sync` is off.
- [x] **3. Web: package and payments.** Settings shows the package, what it includes, the end date and payments; screens for features not included say so instead of failing; the ending-soon warning.
      _Check:_ in Chrome: a shop whose package lacks `reports` sees the message on the overview; the owner sees the payment the admin entered.
- [x] **4. Phone: package.** The linked phone keeps the last package it received and shows it in Settings; records waiting because `sync` is not included say why.
      _Check:_ unit tests for the engine; in Chrome, a phone of a shop without `sync` shows the reason.

## How it is built

- Server: the `billing` app in dukaft-backend (`models.py`, `plans.py` for the current package and the checks, `admin.py`, `api.py` for `GET shops/<shop>/billing`).
- Web: `has(shop, feature)` in `src/web/api.ts`, `NotIncluded` in `src/web/ui.tsx`, the package panel in `src/routes/web/settings.tsx`.
- Phone: the package is kept in the sync link (`src/sync/engine.ts`) and shown by `src/features/sync/SyncCard.tsx`.
- Also decided while building: closing and reopening a day stay allowed on the web without `web_records`; a phone over the phone limit is not linked and keeps its records; the end date owners see counts subscriptions that follow without a gap, so paying early does not show the "ends soon" warning.

## Later

Mobile-money payments straight to the app; reminders by SMS or WhatsApp before a package ends; discounts and trial periods; a custom admin panel if Django's becomes limiting.
