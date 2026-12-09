# Pilot with real shops

**Goal:** know, from the records themselves, whether shops keep using the app and pay for it.

**Records and money rules:** [01-data-model.md](01-data-model.md) · **Packages and payments:** [06-admin-packages.md](06-admin-packages.md)

## Pass mark (decided 9 December 2026)

Of 10 pilot shops, **5 record on most days in week four** and **3 pay**.

- **Week four** is days 22 to 28 after the shop's pilot start date. Week one is days 1 to 7.
- **Records on a day** means at least one record on that business date that is not voided, of any kind, made on a phone or the web. Closing the day counts.
- **Most days** means at least 4 of the 7 days.
- **Pays** means at least one payment, not cancelled, entered in the admin panel on or after the start date (payments are collected by hand during the pilot).
- The numbers (10, 5, 3, 4 of 7) are settings, so they can change without changing code.
- The server only sees a shop whose phone is linked (sync) or which works on the web. **Every pilot shop must be linked**; a phone kept offline for days counts once it syncs, because records keep their business dates.

## Tasks

- [x] **1. Pilot shops and progress.** Platform staff mark a shop as a pilot shop with its start date and a note. A "Pilot progress" page in the admin panel lists each pilot shop with the days recorded in each of its first four weeks, whether week four reached 4 of 7, and whether it paid; at the top, how many shops pass each part against the pass mark and whether the pilot passes.
      _Check:_ tests for the week counting (voided records, several records on one day, records after week four, a shop with no records), for payments (cancelled ones do not count) and for the overall result; the admin page opens for staff only.
      _Done:_ the `pilot` app in the backend (`pilot/progress.py`, admin page Pilot → Pilot shops), tested in `tests/test_pilot.py`. The result says "not decided yet" while week four or shops still to join could change it; a pass is final.

## Later

Exporting the progress as CSV; reminders to a shop that has not recorded for some days; a pass mark per region.
