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
      _Status:_ built; `npm run check:offline` passes in desktop Chrome. No https host for now (December 2026), so the app is tested in a desktop browser at phone sizes on localhost; see [Browser check at phone size](#browser-check-at-phone-size). The browser check passed in December 2026. The phone check waits until there is an https host.
- [x] **3. Records and calculations.** Types and balance, sales and expected-cash functions.
      _Check:_ tests for partial payments, voids and transfers.
- [x] **4. Saving on the phone.** IndexedDB replaces the in-memory store. Shop setup screen. No sample data in a real shop.
      _Check:_ entries survive closing the app.
      _Done:_ `src/storage/`; the sample shop is separate and marked `demo`. Checked by reloading in `npm run check:app` and reopening in `ledger-service.test.ts`.
- [x] **5. Sales.** Cash, mobile money, credit and part-paid.
      _Check:_ a cash sale takes under 10 seconds.
      _Done:_ a repeat item is two taps (quick pick, Hifadhi); a new item is name, price, Hifadhi. Time it again on the phone in task 13.
- [x] **6. Customers and debts.** Customer list, balance, history, opening debt, partial and full repayment.
- [x] **7. Money out.** Expenses, household withdrawals, cash and mobile transfers.
- [x] **8. Corrections.** Void with a reason, and re-enter. History stays visible.
- [x] **9. Daily closing.** Expected against counted cash, difference and note.
- [x] **10. Home and reports.** Rebuild on the new records and replace the misleading profit figure.
      _Done:_ reports show sales, money in and out, credit and top items. (Profit was added later as an estimate: task 16.)
- [x] **11. Backup and restore.** Export to a file and restore it on another phone.
      _Check:_ totals match after restoring.
      _Done:_ download or share a JSON file from Settings; restore from Settings or the setup screen, after a confirmation. Checked in `npm run check:app`.
- [x] **12. Swahili interface.** All text in Swahili, reviewed by a local speaker.
      _Done:_ all text is in `src/i18n/sw.ts` and the page language is `sw`. Reviewed in December 2026; no corrections were needed.
- [ ] **13. Pre-pilot check.** One full practice day on a low-cost Android phone, offline.
      _Status:_ the same day runs in headless Chrome in `npm run check:app`. Waiting for the phone; follow [pilot-practice-day.md](pilot-practice-day.md).
- [x] **14. PIN logic.** Set, check, change and remove a PIN; the recovery code; the wait after wrong tries; locking after time away. See [PIN on a shared phone](#pin-on-a-shared-phone).
      _Check:_ unit tests, including that a reload does not reset the wait.
      _Done:_ `src/features/lock/pin.ts`, tested in `pin.test.ts`.
- [x] **15. PIN screens.** The lock screen, and a PIN section in Settings (set, change, remove, lock now).
      _Check:_ in Chrome at phone size: set a PIN, reload, a wrong PIN then the right one opens the app; the recovery code removes the PIN; the web system is not locked.
      _Done:_ `src/features/lock/` (LockGate, PinSettings); checked in `npm run check:lock` (16 checks), which also shows that a reload keeps the wait. Locking after 5 minutes away is covered by unit tests.
- [x] **16. Estimated profit.** The margin in Settings (owners only on a linked phone), and the estimate on the reports screen with how it was worked out ([01-data-model.md](01-data-model.md#profit)). Needs backend task 9 for linked phones.
      _Check:_ unit tests for the estimate; in Chrome at phone size: set a margin, the report shows the estimate; a linked phone gets the margin from the web.
      _Done:_ `estimatedProfit` in `src/domain/ledger.ts`; the margin in Settings and backups; sync sends it only when changed on the phone, so a rename never clears one set on the web. Checked in `npm run check:profit`.

## PIN on a shared phone

Decided 9 December 2026, for a phone that an owner and an employee, or family, share.

- **Optional, set in Settings.** Four digits, one PIN for the phone. The phone app has no roles, so it is not a PIN per person.
- **Kept on this phone only.** The PIN is stored as a salted hash (PBKDF2), apart from the shop's data: it is not in backups and is not synced. Restoring a backup keeps the phone's PIN.
- **When it asks.** When the app is opened, and when it comes back after 5 minutes away. Settings has "lock now".
- **Wrong tries.** After 5 wrong tries the lock screen waits 30 seconds before the next try, and the wait doubles after each further wrong try (up to 15 minutes). Reloading the page does not reset it.
- **Forgotten PIN.** When the PIN is set, the phone shows an 8-digit recovery code once, to write down and keep away from the phone. Entering it on the lock screen removes the PIN. Without the code, the way back is clearing the app's data and restoring a backup, or linking the phone to the shop again if it was linked.
- **What it is for.** It keeps out casual use. It is not encryption: someone with the phone and technical skill can still read the browser's data.
- **The web system is not affected:** it has its own login.

## Ready for shops when

- All tasks are ticked.
- The practice day's closing matches a hand count.
- Shopkeepers have been told what is stored, and how to back it up.
- Data protection duties for customer names and debts have been checked.

## Offline notes

How the app works without internet (task 2):

- `public/manifest.webmanifest` and `public/icons/` make it installable. Redraw icons with `npm run icons`.
- `src/pwa/service-worker.js` is a template. The build fills in that build's file list and writes `/sw.js`.
- On the first online visit, the phone stores the app files and the main screens. Detail screens open from the stored home screen.
- Screens come from the network if it answers within 4 seconds, otherwise from the phone.
- A new deploy takes effect after the app is fully closed and reopened.
- The service worker runs only in production builds, never in the dev server or Lovable's preview.
- Test: `npm run build:node`, then `npm run check:offline`.

### Browser check at phone size

Used while there is no https host. `localhost` counts as secure, so the service worker and offline mode work there.

1. `npm run build:node`, then `node .output/server/index.mjs` and open `http://localhost:3000` in Chrome or Edge.
2. Open DevTools (F12) and turn on the device toolbar (Ctrl+Shift+M).
3. Check each screen at widths 320, 360, 390 and 430 px: nothing cut off, nothing scrolling sideways, buttons easy to reach.
4. Under **Application > Service workers**, check the worker is running. Then under **Network**, choose **Offline**, reload, and visit every screen.
5. Record a sale, a debt and a repayment, close the day, reload, and check that nothing was lost.

This does not prove that it installs on a real phone, or how fast it is on a cheap one. A real phone can reach the same localhost without https through Chrome's USB port forwarding (`chrome://inspect` on the computer, forward port 3000).

### Phone check

Needs an https host.

1. Open the published app in Chrome on Android, online, and wait a few seconds.
2. Choose **Install app** or **Add to Home screen** from the menu.
3. Turn on flight mode and close the app completely.
4. Open it from the home screen and visit every screen.

## Checks

| Command                 | What it does                                                                    |
| ----------------------- | ------------------------------------------------------------------------------- |
| `npm test`              | Unit tests: dates, money, records, ledger, storage, backup, colour contrast     |
| `npm run typecheck`     | TypeScript                                                                      |
| `npm run build:node`    | Production build that runs locally                                              |
| `npm run check:offline` | The built app installs, and opens every main screen with the server stopped     |
| `npm run check:app`     | A full shop day in Chrome at phone size; screenshots go to `.output/app-check/` |

`check:app` sets up a shop, sells for cash and on credit, takes a repayment, records an expense, a household withdrawal and a transfer, corrects and voids records, closes the day, reloads, backs up, restores, and switches to dark mode.

## Wording review

For task 12. All visible text is in `src/i18n/sw.ts`. Ask the reviewer to check in particular:

- Record names: Mauzo, Malipo ya deni, Deni la zamani, Matumizi, Matumizi ya nyumbani, Kuhamisha pesa, Kufunga siku.
- Closing words: Pesa inayotarajiwa kwenye droo, Imezidi, Imepungua.
- Short weekday names on the reports chart (Jtt, Jnn, Jtn, Alh, Iju, Jmo, Jpi) and month names (Jan … Des).
- Error messages: they should say what to do next.
- Whether "droo", "nakala" and "taslimu" are the words shopkeepers use.

Change wording only in `sw.ts`, then run `npm test` and `npm run check:app`, which look for some of these words.
