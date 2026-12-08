# Web system

**Status:** started December 2026 with the backend ([03-backend.md](03-backend.md)), before the pilot.

**Code:** this repository, the same app as the phone. Web screens live under `/web`, need a login, and read and write through the backend API. The phone screens stay offline-first and unchanged until sync ([04-sync.md](04-sync.md)).

**Users:** shop owners, managers and employees, each seeing what their role allows (see the roles table in [03-backend.md](03-backend.md#decisions)). Platform staff use the admin panel in the backend.

## Layout

- Wide screens: a side menu with the shop name and the user's role, and the content beside it. Narrow screens: the same menu in a sheet, so it also works on a phone browser.
- Same colours, font and Swahili words as the phone app ([08-design-standards.md](08-design-standards.md)).
- Tables for lists on wide screens; the same rows as the phone on narrow ones.

## Tasks

Start each one after the backend task it needs.

- [ ] **1. Login.** `/web/login` with email and password; choose a shop if the user has more than one; log out. Needs backend task 3.
      _Check:_ a wrong password shows a clear message; a logged-out visit to any `/web` page goes to the login.
- [ ] **2. Layout and menu.** Side menu showing only what the role allows. Needs task 1.
- [ ] **3. Records.** List with search and filters; add a sale, repayment, expense, household use or transfer; managers and owners void and correct. Needs backend task 4.
- [ ] **4. Overview.** Sales, money in and out, debts and a chart for a date range. Owners and managers only. Needs backend task 5.
- [ ] **5. Customers and statements.** Balances, one customer's history as a statement that can be printed. Needs backend task 5.
- [ ] **6. Staff.** Owners add, change and remove staff and reset passwords. Needs backend task 6.
- [ ] **7. Import from the phone.** Owners upload a phone backup into the shop. Needs backend task 7.

## Later

Time each phone last synced (after sync), products, wholesaler bills, subscription.
