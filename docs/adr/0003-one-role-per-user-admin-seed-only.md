# 0003 — One Role per User, Admin only through the seed

**Status:** accepted (2026-12-05)

## Decision
- `users.role` is a single value of the enum `Role { admin, tourist, guide }`.
- At registration the User chooses `tourist` or `guide`; the API rejects `admin` (validation, not just the UI).
- The Admin account is created exclusively by the seed script (credentials from env variables).

## Why
- Simple for 12 hours; prevents privilege escalation through registration.

## Consequences
- A person who wants to be both a Tourist and a Guide needs two accounts (a deliberate simplification). If needed, moving to a `user_roles` table is a migration, not a redesign.
