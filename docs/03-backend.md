# Backend (outline)

**Starts when** the pilot passes. Expand this file then.

**Stack:** Django, Django REST Framework, PostgreSQL, one modular application, API under `/api/v1/`.

## First scope

- Custom user model, created before the first migration
- Shops, memberships and roles
- The records in [01-data-model.md](01-data-model.md)
- Each shop's data isolated on the server, with tests proving it
- Import of a pilot shop's backup file

## Later

Products and stock, suppliers and purchases, branches.

## Decide first

- Login by phone number or email, and password recovery
- Hosting, and database backups with a tested restore
