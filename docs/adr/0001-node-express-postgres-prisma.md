# 0001 — Node + TypeScript + Express, Postgres (Docker) + Prisma, schema in /database

**Status:** accepted (2026-12-05)

## Context
A 12-hour hackathon, the frontend is not yet decided (React or React Native). The jury runs the source code and judges technical quality and responsibility toward data.

## Decision
- Monorepo: `/backend` (Node 22, TypeScript, Express), `/database`, `/frontend` (empty for now).
- The backend is layered, by feature modules (e.g. `auth`):
  - **route**: maps the HTTP method + path to a controller and attaches middleware (validation, `requireAuth`, `requireRole`, rate limit).
  - **controller**: reads the request (validated body/params, `req.user`), calls the service, builds the HTTP response (status + JSON). No business logic or database access.
  - **service**: business logic (hashing, tokens, rules). The only layer that talks to the database (Prisma client). Knows nothing about Express (`req`/`res`). Throws business errors as typed `AppError`s that the central error handler turns into `{ error: { code, message } }`.
- Database: PostgreSQL in Docker (`docker compose` from `/database`).
- ORM: Prisma 7 (driver adapter `@prisma/adapter-pg`). `schema.prisma` and migrations live in `/database`; the Prisma CLI is run from `/backend` (`prisma.config.ts` points to `/database`), and the client is generated into the backend (`src/generated/prisma`, not in git). The seed script is in the backend because it uses the same password hashing as the application.
- The Postgres container is on host port 5433 (5432 often conflicts with a local Postgres).

## Why
- Same language as the frontend → shareable types.
- Prisma: type-safe queries, native Postgres enum, migrations as readable `.sql` files in git, parameterized queries (no SQL injection), Studio for the demo.
- `/database` as the single place for everything about the database.

## Consequences / trade-offs
- Complex queries for the Recommendation (PostGIS, pgvector, full-text) go through `$queryRaw` — Prisma does not model them well.
- `prisma generate` must be run after a schema change (tied to npm scripts).
- Authorization is in the application (Express middleware), not in the database (no RLS as with Supabase). Rejected: Supabase (auth outside our backend), SQLite (weaker scaling story).
