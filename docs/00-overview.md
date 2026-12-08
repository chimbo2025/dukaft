# Overview

The whole system, the order of work and where we are. The product, pilot plan and design rules are in the [README](../README.md).

## Parts

| Part             | What it is                                         | Plan                                             |
| ---------------- | -------------------------------------------------- | ------------------------------------------------ |
| Data model       | Records and money rules shared by all parts        | [01-data-model.md](01-data-model.md)             |
| Design standards | Interface and code rules for mobile and web        | [08-design-standards.md](08-design-standards.md) |
| Mobile pilot     | Offline counter app (PWA)                          | [02-mobile-pilot.md](02-mobile-pilot.md)         |
| Backend          | Django API and database                            | [03-backend.md](03-backend.md)                   |
| Sync             | Two-way exchange between phones and backend        | [04-sync.md](04-sync.md)                         |
| Web dashboard    | Owner and manager screens                          | [05-web-dashboard.md](05-web-dashboard.md)       |
| Admin & packages | Platform staff manage shops, packages and features | [06-admin-packages.md](06-admin-packages.md)     |
| AI model         | Swahili entry assistant                            | [07-ai-model.md](07-ai-model.md)                 |

## Order of work

| Step | Work                                  | Starts when                     | Status                                                          |
| ---- | ------------------------------------- | ------------------------------- | --------------------------------------------------------------- |
| 1    | Data model                            | Now                             | Done                                                            |
| 2    | Mobile pilot                          | Data model is agreed            | Tasks 1 and 3–11 done; 2, 12 and 13 need a phone and a reviewer |
| 3    | Shop visits and pilot with real shops | Visits now; pilot after step 2  | Not started                                                     |
| 4    | Backend, then sync                    | Pilot passes                    | Outline                                                         |
| 5    | Web dashboard                         | Sync works                      | Outline                                                         |
| 6    | Admin and packages                    | Before charging through the app | Outline                                                         |
| 7    | AI model                              | Ledger is in daily use          | Outline                                                         |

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

- [ ] Pilot pass mark (proposed: of 10 shops, 5 record most days in week four and 3 pay)
- [ ] Play Store app, or is installing from the browser enough?
- [ ] Show profit in the pilot? Proposed: no, see [01-data-model.md](01-data-model.md#profit)
- [ ] Does the app need a PIN on a shared phone?
