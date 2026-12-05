# BizKod backend

Express 5 + TypeScript + Prisma 7 + PostgreSQL (Docker). Decisions: [`docs/adr`](../docs/adr), spec: [`docs/specs/0001-auth.md`](../docs/specs/0001-auth.md).

## Getting started

```bash
# 1. Database (from the repo root)
cd database && docker compose up -d && cd ..

# 2. Backend
cd backend
cp .env.example .env          # set JWT_ACCESS_SECRET (e.g. `openssl rand -hex 32`) and ADMIN_PASSWORD
npm install                   # postinstall generates the Prisma client
npm run db:deploy             # apply migrations
npm run db:seed               # admin + demo tourist/guide (password: Demo12345!)
npm run dev                   # http://localhost:4000
```

The tests use a separate database `bizkod_test` (created by `database/init` on the container's first start):

```bash
cp .env.test.example .env.test
npm test                      # refuses to run if the database is not *_test (the tests run TRUNCATE)
```

| Script | What it does |
|---|---|
| `npm run dev` | server with auto-reload |
| `npm test` | integration tests (HTTP → real test database) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:migrate` | new migration after changing `database/prisma/schema.prisma` |
| `npm run db:studio` | Prisma Studio (database GUI) |

## Structure

```
src/
  app.ts                 createApp(): assembles the Express app (without listen)
  server.ts              entry point
  config/env.ts          env variable validation (zod)
  lib/                   Prisma client, AppError
  mail/                  Mailer port + Console (dev) / InMemory (test) adapters
  middleware/            validate, requireAuth/requireRole, rate limit, error handler
  modules/auth/
    auth.routes.ts       path → middleware → controller
    auth.controller.ts   HTTP ↔ service, no logic
    auth.service.ts      business logic, the only layer that uses Prisma
    auth.schemas.ts      zod input schemas
    tokens.ts, password.ts
  scripts/seed.ts
test/                    Vitest + supertest
```

## API (`/api/auth`)

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/register` | `email, password, firstName, lastName, role: tourist\|guide` | 201 `{ user }` |
| POST | `/login` | `email, password` | 200 `{ accessToken, refreshToken, user }` |
| POST | `/refresh` | `refreshToken` | 200 `{ accessToken, refreshToken }` |
| POST | `/logout` | `refreshToken` | 204 |
| GET | `/me` | — (`Authorization: Bearer`) | 200 `{ user }` |
| POST | `/forgot-password` | `email` | 202 (outside production the link is printed to the server console; in production nothing is sent until there is a real mailer) |
| POST | `/reset-password` | `token, newPassword` | 204 |

Errors: `{ error: { code, message, details? } }`.

Behind a reverse proxy (nginx, PaaS) set `TRUST_PROXY` (e.g. `1`), otherwise the rate limit only sees the proxy's IP. The value `true` is rejected because a client could bypass the rate limit via `X-Forwarded-For`.

Protecting new routes:

```ts
router.post('/offers', requireAuth(config), requireRole('guide'), controller.create);
```
