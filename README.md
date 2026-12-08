# dukaLedger

A mobile-first shop ledger for dukas in Zanzibar. The goal is to help a shop owner see, every day, where the money went: sales, customer debts, expenses, household use and cash on hand.

**Demo**: https://dukaft.lovable.app

## Current status (December 2026)

**Prototype. Not ready for real bookkeeping.** It runs on sample data and nothing is saved: reloading the page loses every change.

### What works

| Screen  | What it does                                                          |
| ------- | --------------------------------------------------------------------- |
| Home    | Today's sales, expenses and profit, total unpaid debts, recent entries |
| Add     | Record a sale (_mauzo_), expense (_matumizi_) or debt (_deni_)        |
| Records | Search and filter entries by type, text and date; mark a debt as paid |
| Reports | Sales against expenses for the last 7 or 30 days, top 5 items         |

### Known problems

- No data storage, backend or user accounts.
- Credit sales and repaid debts are not counted in sales or profit.
- No partial repayments and no total per customer.
- The date is taken in UTC, so "today" is wrong between midnight and 3 a.m. in Zanzibar.
- Profit is sales minus all expenses, so buying stock looks like a loss.
- Entries accept empty or future dates, and cannot be edited or removed.
- The interface mixes English and Swahili.
- No automated tests.

## The product we are building

A **Swahili, offline-first shop-control system**: quick to use at the counter, working without internet, and honest about money. Debt tracking is one part of it, not the whole product.

It will start serving people as a **pilot** with a small number of real shops.

### Mobile and web

One codebase serves both.

|             | Mobile counter app                          | Web dashboard                                       |
| ----------- | ------------------------------------------- | --------------------------------------------------- |
| Used by     | Shopkeepers and staff                       | Owners, managers and platform admin                 |
| For         | Sales, debts, repayments, daily closing     | Reports, statements, products, staff, subscriptions |
| Connection  | Works offline                               | Online                                              |
| Available   | Pilot, installed from the browser (PWA)     | Stage 2, with the backend                           |

- What a user sees depends on their role, not on screen size or signal. The server enforces permissions.
- Sync goes both ways. It runs while the app is open and shows what is waiting or was rejected.
- Each record has a unique ID, and the server notes when it arrived, because phone clocks can be wrong.
- The dashboard shows when each phone last synced.
- Browser storage can be cleared, so the pilot needs backup and restore.
- Still to check: PWA support with the current TanStack Start and Lovable build.

### Pilot version (next to build)

- [ ] Installable on a phone and usable offline
- [ ] Cash and credit sales, recorded in a few seconds
- [ ] Partial and full repayments
- [ ] Balance for each customer
- [ ] Household withdrawals (cash or goods), kept apart from shop expenses
- [ ] Cash and mobile money tracked separately
- [ ] Daily closing: expected cash against counted cash
- [ ] Data saved on the phone, with backup and restore
- [ ] Corrections that keep a history instead of overwriting
- [ ] Swahili interface
- [ ] Fix the date and profit problems above

The pilot must accept a typed item and amount. Shops should not have to set up a product list before their first sale.

### Before and during the pilot

1. Visit dukas and learn how they record credit and close the day today.
2. Run the pilot for at least six weeks, so that it covers a payday.
3. Offer it free at first, then ask shops to pay.

Proposed pass mark, to confirm before starting: of 10 pilot shops, 5 still record most days in week four and 3 pay.

## Roadmap

| Stage               | Features                                                                               |
| ------------------- | -------------------------------------------------------------------------------------- |
| 1. Pilot            | The checklist above                                                                    |
| 2. If it passes     | Backend and two-way sync, owner web dashboard, customer credit limits, WhatsApp reminder drafts, wholesaler debts   |
| 3. If shops ask     | Stock and local units, staff roles, customer statements, restock and expiry alerts     |
| 4. AI experiments   | Swahili text and voice entry first; later receipt photos and questions about the shop |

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

**Planned backend (stage 2):** Django, Django REST Framework and PostgreSQL, as a single modular application.

| Path                  | Contents                                  |
| --------------------- | ----------------------------------------- |
| `src/routes/`         | The four screens and the root layout      |
| `src/store/ledger.tsx` | In-memory ledger state                    |
| `src/data/entries.ts` | Entry type, formatting and sample entries |
| `src/components/`     | Entry card, bottom navigation, UI kit     |

## Development

You need Node.js and npm ([install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Lovable

This project is connected to [Lovable](https://lovable.dev) and can be edited in the [Lovable editor](https://lovable.dev/projects/a4cfc2b6-6df1-4c98-a003-6a6b008fd0c4). Changes made there are committed to this repository, and pushes to `main` sync back. Do not rewrite published history (no force push, or rebase or amend of pushed commits).
