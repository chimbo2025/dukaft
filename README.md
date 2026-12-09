# dukaLedger

A mobile-first shop ledger for dukas in Zanzibar. The goal is to help a shop owner see, every day, where the money went: sales, customer debts, expenses, household use and cash on hand.

## Current status (December 2026)

**The pilot app is built and works offline.** Records are saved on the phone (IndexedDB) and can be backed up to a file and restored. It has not yet been used in a real shop.

Still to do before the pilot starts (see [docs/02-mobile-pilot.md](docs/02-mobile-pilot.md)):

- Install it on a real phone over https and check that it works offline (task 2).
- Hold a practice day with a shopkeeper (task 13, [docs/pilot-practice-day.md](docs/pilot-practice-day.md)).

The Lovable demo link (https://dukaft.lovable.app) may show an older version.

### What works

| Screen                       | What it does                                                                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home (_Nyumbani_)            | Cash in the drawer, today's sales, money in and out, customers' debts, recent records, backup reminder                                              |
| Add (_Ongeza_)               | Sales paid in cash, mobile money, on credit or part-paid; repayments; old debts; expenses and stock; household cash or goods; cash/mobile transfers |
| Records (_Kumbukumbu_)       | Search and filter by type and date; open a record; void it or correct it, keeping the history                                                       |
| Customers (_Wateja_)         | Balance per customer, history, partial or full repayments                                                                                           |
| Close the day (_Funga siku_) | Expected cash against counted cash, with the difference saved                                                                                       |
| Reports (_Ripoti_)           | Sales, money in and out for a period, a daily chart and top items. No profit figure, because stock bought is not a loss                             |
| Settings (_Mipangilio_)      | Shop details, light or dark theme, storage, backup and restore, link to the shop on the server (sync)                                               |

A sample shop with 20 days of records can be loaded from the first screen, to try the app before using it for real.

### Web system (December 2026)

Owners, managers and employees can also work from a computer at `/web`, logged in with email and password. Records go to the server ([dukaft-backend](docs/03-backend.md)). An owner can also import a phone backup.

**Phones and the server sync** ([docs/04-sync.md](docs/04-sync.md)). In Settings (or on the first screen of a new phone), log in with the web system's email and password: the phone's records join the shop on the server, and records from other phones and the web come to the phone. It syncs while the app is open, and keeps working offline in between. Settings shows what is waiting and anything the server refused, with the reason. The web overview lists each linked phone and when it last synced.

**Packages and payments** ([docs/06-admin-packages.md](docs/06-admin-packages.md)). Platform staff set up packages (which features each includes, how many staff and phones) and record payments by hand in the admin panel; a payment adds its months to the shop's subscription. The server refuses what a shop's package does not include, but never blocks reading, closing the day or exporting. Owners see their package, its end date and their payments in Settings on the web and the phone. Until prices are decided every shop is on a default package that includes everything.

**Write an entry in words** ([docs/07-ai-model.md](docs/07-ai-model.md)). On the web's records page and the Add screen of a linked phone, the shopkeeper can type a sentence such as _"nimeuza sukari 3000 kwa mpesa"_ or _"Juma amekopa unga 4500"_. The normal form opens filled in, and nothing is saved until they press save. For now a rule-based reader on the server does the reading; the AI model replaces it later. Saved sentences are kept, with customer names hidden, to train and test that model.

| Role           | Can                                                                             |
| -------------- | ------------------------------------------------------------------------------- |
| Owner          | Everything: overview, records, customers and statements, closing, staff, import |
| Manager        | Overview, records, customers and statements, closing; void and correct records  |
| Employee       | Add records and customers, close the day; see today's records only              |
| Platform staff | Admin panel: shops (suspend, activate), users, records read-only, action log    |

It runs on this computer for now; it needs an https host before shops can use it.

## The product we are building

A **Swahili, offline-first shop-control system**: quick to use at the counter, working without internet, and honest about money. Debt tracking is one part of it, not the whole product.

It will start serving people as a **pilot** with a small number of real shops.

### Mobile and web

One codebase serves both.

|            | Mobile counter app                      | Web dashboard                                       |
| ---------- | --------------------------------------- | --------------------------------------------------- |
| Used by    | Shopkeepers and staff                   | Owners, managers and platform admin                 |
| For        | Sales, debts, repayments, daily closing | Reports, statements, products, staff, subscriptions |
| Connection | Works offline                           | Online                                              |
| Available  | Pilot, installed from the browser (PWA) | Being built now, with the backend                   |

- What a user sees depends on their role, not on screen size or signal. The server enforces permissions.
- Sync goes both ways. It runs while the app is open and shows what is waiting or was rejected.
- Each record has a unique ID, and the server notes when it arrived, because phone clocks can be wrong.
- The dashboard shows when each phone last synced.
- Browser storage can be cleared, so the pilot needs backup and restore.
- The pilot is a PWA: a service worker keeps it working offline once it has been opened over https.

### Pilot version (stage 1)

- [x] Installable on a phone and usable offline (built; still to check on a real phone)
- [x] Cash and credit sales, recorded in a few seconds
- [x] Partial and full repayments
- [x] Balance for each customer
- [x] Household withdrawals (cash or goods), kept apart from shop expenses
- [x] Cash and mobile money tracked separately
- [x] Daily closing: expected cash against counted cash
- [x] Data saved on the phone, with backup and restore
- [x] Corrections that keep a history instead of overwriting
- [x] Swahili interface, reviewed by a Swahili speaker
- [x] Dates use Zanzibar time; reports show no misleading profit figure

The pilot must accept a typed item and amount. Shops should not have to set up a product list before their first sale.

### Before and during the pilot

1. Visit dukas and learn how they record credit and close the day today.
2. Run the pilot for at least six weeks, so that it covers a payday.
3. Offer it free at first, then ask shops to pay.

Proposed pass mark, to confirm before starting: of 10 pilot shops, 5 still record most days in week four and 3 pay.

## Roadmap

| Stage                  | Features                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------- |
| 1. Pilot               | The checklist above                                                                   |
| 2. Now (Dec 2026)      | Backend, web system for owners, managers and employees, admin panel, two-way sync     |
| 3. If the pilot passes | Customer credit limits, WhatsApp reminder drafts, wholesaler debts                    |
| 4. If shops ask        | Stock and local units, restock and expiry alerts                                      |
| 5. AI experiments      | Swahili text and voice entry first; later receipt photos and questions about the shop |

Pricing is not decided. It will be set from what pilot shops are willing to pay.

## Design rules

- **Works offline.** Recording money never depends on a connection or on AI.
- **Code does the arithmetic.** Totals, balances and limits are never left to an AI model.
- **AI only drafts.** Nothing is saved until the shopkeeper confirms it.
- **Reminders stay private and polite.** The shopkeeper reviews and sends each one. No public debt lists.
- **Each shop's data is isolated**, enforced on the server.
- **Check data protection duties** before collecting customers' names, numbers and debts.

## Technology

**Now:** React 19, TypeScript, TanStack Start and Router, Tailwind CSS 4, Vite.

**Backend (being built):** Django and Django REST Framework in the separate `dukaft-backend` repository; SQLite for now, PostgreSQL once hosted. Plan: [docs/03-backend.md](docs/03-backend.md).

| Path                   | Contents                                                                |
| ---------------------- | ----------------------------------------------------------------------- |
| `src/routes/`          | Screens and the root layout                                             |
| `src/features/`        | Larger screen parts: home, add, records, customers, backup, setup       |
| `src/domain/`          | Records, money, dates, validation and the ledger arithmetic, with tests |
| `src/storage/`         | IndexedDB storage, the ledger service, backup and restore, sample shop  |
| `src/store/ledger.tsx` | React state on top of the ledger service                                |
| `src/components/`      | Shared layout, forms, record cards, bottom navigation, UI kit           |
| `src/i18n/sw.ts`       | Every Swahili word on the screens                                       |
| `src/pwa/`             | Service worker and its registration                                     |
| `scripts/`             | Node build, offline and app checks, icon maker                          |
| `docs/`                | The plans; start with [docs/00-overview.md](docs/00-overview.md)        |

## Development

You need Node.js and npm ([install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

### Web system and backend

The web screens are at `/web` in this app. They need the backend, in the separate `dukaft-backend` folder next to this one: follow its README to start it on port 8000, then open `http://localhost:3000/web` (or the dev server's address) and create an account. The admin panel for platform staff is at `http://localhost:8000/admin/`.

Checks to run before committing:

```sh
npm test              # unit tests
npm run typecheck
npm run lint
npm run build:node    # build that runs with node .output/server/index.mjs
npm run check:offline # starts the node build itself; run build:node first
npm run check:app     # starts the node build itself; run build:node first
npm run check:web     # web system against a throwaway backend on port 8000
npm run check:sync    # a phone and the web syncing, same throwaway backend
npm run check:packages # packages and payments on the web and a phone, same backend
npm run check:assistant # writing an entry in words, web and phone, same backend
```

The offline app only works over https or on localhost, because browsers only run service workers there.

## Lovable

This project is connected to [Lovable](https://lovable.dev) and can be edited in the [Lovable editor](https://lovable.dev/projects/a4cfc2b6-6df1-4c98-a003-6a6b008fd0c4). Changes made there are committed to this repository, and pushes to `main` sync back. Do not rewrite published history (no force push, or rebase or amend of pushed commits).
