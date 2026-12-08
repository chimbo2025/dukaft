# Mobile pilot

**Goal:** a shopkeeper can run a real day on their phone, offline, and trust the numbers.

**Records and money rules:** [01-data-model.md](01-data-model.md)

**Interface and code rules:** [08-design-standards.md](08-design-standards.md)

**Not included:** backend, login, sync, web dashboard, stock and products, staff roles, reminders, AI.

## Tasks

Do them in order. Each should fit in one working session.

- [x] **1. Foundations.** Add a test runner. Shop-time date helper. Date and amount validation. Folder structure. Light and dark colour tokens from the design standards, passing contrast in both modes, with a mode switch.
      _Check:_ tests cover the hours between midnight and 3 a.m.
- [ ] **2. Offline install spike.** Make the app installable and openable without internet, with the current TanStack Start and Lovable build.
      _Check:_ opens on an Android phone in flight mode. If it cannot, decide on another approach before continuing.
      _Status:_ built; `npm run check:offline` passes in desktop Chrome. Waiting for the phone check.
- [x] **3. Records and calculations.** Types and balance, sales and expected-cash functions.
      _Check:_ tests for partial payments, voids and transfers.
- [ ] **4. Saving on the phone.** IndexedDB replaces the in-memory store. Shop setup screen. No sample data in a real shop.
      _Check:_ entries survive closing the app.
- [ ] **5. Sales.** Cash, mobile money, credit and part-paid.
      _Check:_ a cash sale takes under 10 seconds.
- [ ] **6. Customers and debts.** Customer list, balance, history, opening debt, partial and full repayment.
- [ ] **7. Money out.** Expenses, household withdrawals, cash and mobile transfers.
- [ ] **8. Corrections.** Void with a reason, and re-enter. History stays visible.
- [ ] **9. Daily closing.** Expected against counted cash, difference and note.
- [ ] **10. Home and reports.** Rebuild on the new records and replace the misleading profit figure.
- [ ] **11. Backup and restore.** Export to a file and restore it on another phone.
      _Check:_ totals match after restoring.
- [ ] **12. Swahili interface.** All text in Swahili, reviewed by a local speaker.
- [ ] **13. Pre-pilot check.** One full practice day on a low-cost Android phone, offline.

## Ready for shops when

- All tasks are ticked.
- The practice day's closing matches a hand count.
- Shopkeepers have been told what is stored, and how to back it up.
- Data protection duties for customer names and debts have been checked.

## Offline notes

How the app works without internet (task 2):

- `public/manifest.webmanifest` and `public/icons/` make it installable. Redraw icons with `npm run icons`.
- `src/pwa/service-worker.js` is a template. The build fills in that build's file list and writes `/sw.js`.
- On the first online visit, the phone stores the app files and the four screens.
- Screens come from the network if it answers within 4 seconds, otherwise from the phone.
- A new deploy takes effect after the app is fully closed and reopened.
- The service worker runs only in production builds, never in the dev server or Lovable's preview.
- Test: `npm run build:node`, then `npm run check:offline`.

### Phone check

1. Open the published app in Chrome on Android, online, and wait a few seconds.
2. Choose **Install app** or **Add to Home screen** from the menu.
3. Turn on flight mode and close the app completely.
4. Open it from the home screen and visit every screen.
