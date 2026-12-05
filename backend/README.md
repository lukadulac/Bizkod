# BizKod backend

Express 5 + TypeScript + Prisma 7 + PostgreSQL (Docker). Decisions: [`docs/adr`](../docs/adr). Specs: [0001 auth](../docs/specs/0001-auth.md), [0002 marketplace rules](../docs/specs/0002-marketplace.md), [0003 build plan and module ownership](../docs/specs/0003-marketplace-api-build-plan.md). Tables: [`docs/database.md`](../docs/database.md).

## Getting started

```bash
# 1. Database (from the repo root)
cd database && docker compose up -d && cd ..

# 2. Backend
cd backend
cp .env.example .env          # set JWT_ACCESS_SECRET (e.g. `openssl rand -hex 32`) and ADMIN_PASSWORD
npm install                   # postinstall generates the Prisma client
npm run db:deploy             # apply migrations
npm run db:seed               # admin, reference data, demo tourist/guide (password: Demo12345!) and a demo service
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
  app.ts                 createApp(ctx): assembles the Express app (without listen)
  app-context.ts         AppContext (prisma, config, clock, paymentProvider, storage, mailer, background)
  server.ts              entry point: builds the context, starts the server and the job timer
  config/env.ts          env variable validation (zod)
  lib/                   Prisma client, AppError + Errors, Clock, violatedConstraint, slugify
  providers/             PaymentProvider (demo, ADR 0005), StorageProvider (local disk / in memory, ADR 0006)
  mail/                  Mailer port + Console (dev) / InMemory (test) adapters
  middleware/            validate, requireAuth/requireRole, rate limit, error handler
  jobs/                  job runner (fixed order) and POST /api/admin/jobs/run
  modules/
    index.ts             FEATURE_MODULES: every marketplace module, mounted under /api
    auth/                routes → controller → service (+ schemas, tokens, password)
    <module>/            <module>.module.ts (router), <module>.jobs.ts for job owners
  scripts/               seed.ts, seed-reference.ts (also used by the tests), seed-data.ts
test/
  helpers.ts             buildTestApp (FakeClock, demo payments, in-memory storage), resetDb
  factories.ts           createUser, createProfile, createCard, createService, createSlot, createBooking, createPendingCity
```

### Marketplace modules

| Module | Owner (spec 0003) | Job |
|---|---|---|
| `files` | Dev A | `cleanupPendingFiles` |
| `profiles` | Dev A | |
| `services` (services, photos, slots, discovery, favorites) | Dev A | |
| `subscriptions` | Dev A | `renewSubscriptions` |
| `locations` (countries, cities) | Dev B | |
| `categories` | Dev B | |
| `payments` (cards, charge and refund core) | Dev B | |
| `bookings` (incl. earnings) | Dev B | `expireBookings`, `completeBookings` |
| `reviews` | Dev B | `publishDueReviews` |
| `reports` | Dev B | |
| `users` (admin deactivation) | Dev B | |

Each module exports a `FeatureModule` whose router uses full paths (`/services/:id`, `/admin/cities`), because every module is mounted at `/api`. Inside a module, keep the auth layering: routes → controller → service (the only layer that uses Prisma). A module calls another module's service with the same `AppContext`.

**Shared files are frozen after the foundation ticket** (app wiring, config, error codes, providers, job runner, test helpers and factories, `package.json`, the Prisma schema, docs). A missing shared piece is a short separate PR.

### Rules for marketplace code

- **Time:** use `ctx.clock.now()`, never `Date.now()` or `new Date()`, for business time. Tests move time with `clock.advance({ hours: 25 })`.
- **Errors:** throw `Errors.*` from `src/lib/errors.ts` (`invalidState`, `deadlinePassed`, `paymentFailed(code)`, `slotTaken`…). A resource the caller may not see is `Errors.notFound()`, not 403.
- **Database rules:** CHECK, partial unique and exclusion constraints back up the service checks. Turn a violation into a clear error with `violatedConstraint(err)`, e.g. `'service_slots_no_overlap'` → `Errors.slotOverlap()`.
- **Payments:** only through `ctx.paymentProvider`. Test cards: `4242 4242 4242 4242` succeeds, `4000 0000 0000 9995` fails with `insufficient_funds`, `4000 0000 0000 0002` with `card_declined`. Never log card data.
- **Jobs:** idempotent, conditional updates (`updateMany … where status = …`), return the number of rows changed. `POST /api/admin/jobs/run` (admin) runs all five in order; `JOBS_INTERVAL_SECONDS=0` turns the timer off.

### Tests

Set up state with the factories, call the API with supertest, check status codes, bodies and, where the rule is about stored data, the rows. `resetDb()` keeps the reference data (countries, the seeded cities and their ids, categories, the monthly plan); get a city id with `seededCityId('barcelona')`.

```ts
const { api, clock } = buildTestApp();
const { user: guide, auth } = await createUser('guide');
const { service } = await createService(guide.id, { status: 'active', withSubscription: true, now: clock.now() });
const slot = await createSlot(service.id, { now: clock.now() });
clock.advance({ hours: 25 });
await api().post(`/api/bookings/...`).set('Authorization', auth);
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
