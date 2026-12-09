# Sync

**Status:** built 9 December 2026, after the backend and web system ([03-backend.md](03-backend.md), [05-web-dashboard.md](05-web-dashboard.md)). Checked in Chrome on this computer (`npm run check:sync`); not yet tried on a real phone, which waits for an https host.

Phones keep working offline exactly as before. A phone that is linked to a shop on the server also sends its changes there and receives everyone else's, whenever it has a connection, so the phone, other phones and the web system show the same shop.

## Requirements

- Both directions: phones send records and receive changes
- Sending the same record twice creates it once
- Runs while the app is open, without relying on background sync
- Shows what is waiting and what was rejected, with the reason
- The server notes when each record arrived and when each phone last synced

## Decisions (9 December 2026)

- **Repayments from two devices that together exceed a balance:** the server accepts both, because the money was really received. The customer then shows money in credit ("Ana salio la ziada"). Every other check of the phone still applies; a record that fails one is rejected and listed on the phone with the reason.
- **Two devices change the same customer or shop details:** the change that reaches the server last wins. The server records who made it and when.
- **Records never change**, except being voided, so they cannot conflict. A void on any device wins: a record voided anywhere is voided everywhere.
- **Linking a phone:** in Settings (or on the first screen of a new phone) the shopkeeper logs in with the web system's email and password and chooses the shop. The phone's own records join that shop: none are lost and none are counted twice, because every record keeps the id the phone gave it. The server's shop name and location replace the phone's. The phone's opening cash count is used only if the server shop has no records yet.
- **A sample (demo) shop cannot be linked.** Clear it first.
- **Roles on the phone:** an employee's phone cannot void or correct records, as on the web. A void sent by an employee is rejected. An employee's phone receives all of the shop's records, because balances and expected cash are worked out on the phone; the web keeps employees to today's records. An owner should link only phones of people they trust with the shop's numbers.
- **A suspended shop** still receives changes but cannot send any; they wait on the phone until the shop is active again.
- **What is stored on the phone for sync:** the login token, the server shop, a cursor (the last change received) and which records and customers the server already has, in the browser's local storage. Logging out of sync keeps every record on the phone.

## How it works

1. Every customer and record on the server gets a new **version number** whenever it is created, voided or edited. Version numbers only go up, one at a time across the whole server.
2. The phone sends `POST /api/v1/shops/<shop>/sync` with its device id, its cursor and everything that changed on the phone since the server last confirmed it: new records, voids, new or edited customers, and shop details.
3. The server applies them (customers first, then records, originals before their corrections), and answers with what it accepted, what it rejected and why, and everything with a version above the cursor, plus the new cursor.
4. The phone saves what it received without checking it again, and remembers what the server has, so it never sends the same thing twice unless it changes.
5. The phone syncs when the app opens, every minute while it is open, a few seconds after any change, and when the connection comes back. Settings has a "sync now" button.

## Tasks

- [x] **1. Server: versions and devices.** Version numbers on records and customers, set on every write (including imports). `Device` with the last sync time. Customers remember who changed them last.
      _Check:_ tests: every write raises the version; versions never repeat.
- [x] **2. Server: sync endpoint.** Push and pull in one request, with the rules above. Devices list for the web.
      _Check:_ tests: sending twice stores once; a void travels both ways; an employee's void is rejected; repayments over the balance are accepted; a second day closing for a date is rejected; another shop's ids are rejected; a suspended shop pulls but cannot push; the cursor never skips a change.
- [x] **3. Phone: sync engine.** Working out what to send, sending it, saving what comes back, remembering the cursor. No screens yet.
      _Check:_ unit tests with a fake server: only changes are sent; received records and voids are saved; a rejected record stays on the phone and is listed.
- [x] **4. Phone: linking and status.** Link in Settings and on the first screen of a new phone; status in Settings (last sync, waiting, rejected with reasons, sync now, unlink); automatic sync while the app is open; employee phones hide void and correct.
      _Check:_ in Chrome: a sale made on the phone appears on the web, and a sale made on the web appears on the phone.
- [x] **5. Web: phones.** The overview lists each phone and when it last synced. Admin page for devices.
      _Check:_ in Chrome, after the phone syncs, the owner sees it on the overview.

## How it is built

- Server: `ledger/sync.py` in dukaft-backend (`POST shops/<shop>/sync`, `GET shops/<shop>/devices`); version numbers in `shops/versions.py`.
- Phone: `src/sync/engine.ts` (what to send, sending, saving what comes back; no React), `src/sync/provider.tsx` (runs it while the app is open), `src/features/sync/SyncCard.tsx` (Settings and the first screen).
- Also decided while building: on a linked phone, only the owner can change the shop's name and location (others see them read-only), and an employee's phone does not offer to edit a customer, because the server would refuse it. A record rejected by the server stays on the phone and is sent again at each sync, so one rejected for a reason that later goes away (a suspended shop) goes through on its own.

## Later

Sync of a shop with more than one branch; telling a phone that its shop was suspended before it tries to send. (A PIN on shared phones is decided in [02-mobile-pilot.md](02-mobile-pilot.md#pin-on-a-shared-phone); it stays on the phone and is not synced.)
