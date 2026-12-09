# Backend

**Status:** tasks 1–8 done in December 2026 (129 tests), before the pilot, so that owners, managers and employees can use a web system as well as the phone (decision of 9 December 2026).

**Code:** separate repository `dukaft-backend`, in `D:\Dev\dukaft-backend` next to this one. It is pushed to GitHub once the empty repository exists there.

**Stack:** Python, Django, Django REST Framework. API under `/api/v1/`. SQLite on the computer for now; PostgreSQL when there is a host, switched by a setting.

## Decisions

- **Login:** email and password, for everyone. A forgotten password is reset by the user from the login page with a link sent by email (below). The shop owner can still reset their staff's passwords, and platform staff anyone's.
- **Password reset by email (decided 9 December 2026):** the login page has "Umesahau nenosiri?". The user gives their email; the server always answers the same way, whether or not an account exists, and sends a Swahili email with a link only when it does (active accounts only). The link opens `/web/reset` and is good for 1 hour and one use (it stops working once the password changes). A reset ends every login of that user. Locally the email goes to the console or a file; a real email service is set by environment variables when there is a host.
- **Sessions:** the API gives a token at login; the web app sends it with each request. Logging out deletes it.
- **Money:** whole shillings as integers, the same as the phone. Never floating-point.
- **Records:** one `Record` table with the phone's fields and a `type` column, instead of a table per type. The phone's UUID is the primary key, so sending a record twice stores it once.
- **Roles in a shop:**

| Role                    | Can                                                                         |
| ----------------------- | --------------------------------------------------------------------------- |
| Owner (_mmiliki_)       | Everything for the shop: dashboard, records, customers, staff, shop details |
| Manager (_meneja_)      | Dashboard, records, customers; void and correct records                     |
| Employee (_mfanyakazi_) | Add records and customers; see today's records                              |
| Platform staff          | Admin panel: all shops, users and packages. Not a shop role                 |

- A user can belong to more than one shop, with a role in each.
- The server checks every permission. Hiding a button is not enough.

## Tasks

Do them in order. Each should fit in one working session.

- [x] **1. Project setup.** Django project, settings from environment variables, SQLite, custom user model with email login (before the first migration), tests with pytest, lint with ruff, a README with how to run it.
      _Check:_ `pytest` passes; the admin panel opens at `http://localhost:8000/admin/` and a platform staff user can log in.
      _Done:_ `accounts.User` logs in by email (stored in lower case, no username); settings from `.env`; 8 tests; admin login checked on a running server.
- [x] **2. Shops and roles.** `Shop`, `Membership` (user, shop, role), `Customer`. Admin pages for them.
      _Check:_ tests for roles; a user with no membership sees no shop.
      _Done:_ `shops` app; roles and what each may do are in `shops/access.py`. 11 tests.
- [x] **3. Login API.** Log in, log out, "who am I" with the user's shops and roles. CORS for the web app on `localhost:3000`.
      _Check:_ tests for wrong password, logged-out requests and expired tokens.
      _Done:_ tokens are stored only as a hash and last 30 days; sign-up makes the owner and the first shop together; login attempts are limited to 10 a minute.
- [x] **4. Records API.** `Record` model as in [01-data-model.md](01-data-model.md), the same validation as `src/domain/validation.ts`, list with filters, create, void, correct. `receivedAt` and `recordedBy` set by the server.
      _Check:_ tests prove one shop never sees or changes another shop's records, and an employee cannot void.
      _Done:_ one `Record` table; `ledger/rules.py` copies the phone's checks and calculations; corrections void and replace in one step; day closings work out expected cash on the server.
- [x] **5. Totals API.** Sales, money in and out, debts and customer balances for a date range, calculated on the server from records, matching `src/domain/ledger.ts`.
      _Check:_ the same sample records give the same totals as the phone's tests.
      _Done:_ `GET summary` matches the phone's own answers for all 22 days of the sample shop, voids included (`tests/test_parity.py`).
- [x] **6. Staff API.** An owner adds an employee or manager by email with a first password, changes a role, removes someone, resets a password.
      _Check:_ a manager or employee cannot do any of it.
      _Done:_ an owner can only reset the password of someone who works in that shop alone, never a platform staff account.
- [x] **7. Import a backup.** Upload a phone backup file into a shop; records already there are skipped.
      _Check:_ importing the same file twice changes nothing.
      _Done:_ originals are saved before their corrections; records whose customer or id belongs to another shop are listed as rejected.
- [x] **8. Admin panel.** Django admin for platform staff: shops (activate, suspend), users, memberships, records read-only, a log of admin actions.
      _Check:_ a suspended shop's users cannot add records but can still read and export.
      _Done:_ records and the admin log are read-only; suspending and activating are written to the log.
- [x] **9. Estimated profit.** The shop's `margin` ([01-data-model.md](01-data-model.md#profit)): stored, in the shop's JSON, changed by owners (API and sync), and the estimate in the summary.
      _Check:_ tests for the margin's limits, who may change it, and the estimate with and without a margin.
      _Done:_ `Shop.margin`; `PATCH shops/<shop>` and sync take `margin` (a phone that leaves it out changes nothing); the summary has `margin` and `total.estimatedProfit`. Tested in `tests/test_profit.py`.
- [x] **10. Password reset by email.** `POST auth/password/forgot` and `POST auth/password/reset`; the email text; email settings from the environment (console by default); the link's address from `WEB_URL`.
      _Check:_ tests: the same answer for known and unknown emails and no email for unknown or inactive accounts, the email matched without regard to case, a link works once and not after an hour, a weak password is refused, all logins end after a reset, the attempts are limited.
      _Done:_ `PasswordForgotView` and `PasswordResetView` in `accounts/api.py`, using Django's one-use reset token; mail through `MAILERS` (console, file or SMTP by environment). Tested in `tests/test_password_reset.py`.

## Later

Packages and payments ([06-admin-packages.md](06-admin-packages.md)), sync with phones ([04-sync.md](04-sync.md)), PostgreSQL and hosting with tested database backups, email for password reset, products and stock, suppliers, branches.
