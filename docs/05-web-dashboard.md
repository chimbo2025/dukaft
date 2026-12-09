# Web system

**Status:** tasks 1–7 done in December 2026. `npm run check:web` runs them in Chrome against a real backend. The new Swahili words (`sw.web` and `serverErrorText` in `src/i18n/sw.ts`) still need a review by a Swahili speaker.

**Code:** this repository, the same app as the phone. Web screens live under `/web`, need a login, and read and write through the backend API. The phone screens stay offline-first and unchanged until sync ([04-sync.md](04-sync.md)).

**Users:** shop owners, managers and employees, each seeing what their role allows (see the roles table in [03-backend.md](03-backend.md#decisions)). Platform staff use the admin panel in the backend.

## Layout

- Wide screens: a side menu with the shop name and the user's role, and the content beside it. Narrow screens: the same menu in a sheet, so it also works on a phone browser.
- Same colours, font and Swahili words as the phone app ([08-design-standards.md](08-design-standards.md)).
- Tables for lists on wide screens; the same rows as the phone on narrow ones.

## Tasks

Start each one after the backend task it needs.

- [x] **1. Login.** `/web/login` with email and password; choose a shop if the user has more than one; log out. Needs backend task 3.
      _Check:_ a wrong password shows a clear message; a logged-out visit to any `/web` page goes to the login.
      _Done:_ `/web/login` and `/web/signup` (an owner makes the account and the first shop together); the token is kept in the browser until logout or expiry.
- [x] **2. Layout and menu.** Side menu showing only what the role allows. Needs task 1.
      _Done:_ `src/routes/web/route.tsx`: side menu on wide screens, the same menu in a sheet on narrow ones.
- [x] **3. Records.** List with search and filters; add a sale, repayment, expense, household use or transfer; managers and owners void and correct. Needs backend task 4.
      _Done:_ `/web/records`: filters, CSV download, add any record type, void and correct (`src/web/RecordForm.tsx`). Employees see today only.
- [x] **4. Overview.** Sales, money in and out, debts and a chart for a date range. Owners and managers only. Needs backend task 5.
      _Done:_ `/web`: 7 days, 30 days or chosen dates; chart, breakdown and top items from the server's totals. Day closing is at `/web/closing`.
- [x] **5. Customers and statements.** Balances, one customer's history as a statement that can be printed. Needs backend task 5.
      _Done:_ `/web/customers` and `/web/customers/$id`, printable with the browser's print.
- [x] **6. Staff.** Owners add, change and remove staff and reset passwords. Needs backend task 6.
      _Done:_ `/web/staff`.
- [x] **7. Import from the phone.** Owners upload a phone backup into the shop. Needs backend task 7.
      _Done:_ `/web/import`.
- [x] **8. Estimated profit.** The margin in Settings (owners), and the estimate on the overview with how it was worked out ([01-data-model.md](01-data-model.md#profit)). Needs backend task 9.
      _Check:_ in Chrome: the owner sets a margin and the overview shows the estimate; managers see it but cannot change the margin.
      _Done:_ the margin in `/web/settings` (owners), the estimate under the overview's breakdown. Checked in `npm run check:profit`.

- [x] **9. Forgotten password.** "Umesahau nenosiri?" on the login page, a page to ask for the link, and `/web/reset` to choose a new password. Needs backend task 10.
      _Check:_ in Chrome: ask for the link, open it from the email, set a new password, log in with it; the link does not work a second time.
      _Done:_ `/web/forgot` and `/web/reset`, a link on the login page. Checked in `npm run check:reset` (14 checks), which reads the email from the files the check's backend writes.

## Running it

1. Start the backend: see the README of `dukaft-backend` (`runserver 8000`).
2. Start this app (`npm run dev`, or the Node build) and open `/web`.
3. The app calls `http://localhost:8000/api/v1`. For another server, build with `VITE_API_URL=https://…/api/v1` and add the app's address to the backend's `CORS_ALLOWED_ORIGINS`.

## Later

Time each phone last synced (after sync), products, wholesaler bills, subscription.
