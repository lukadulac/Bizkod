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
npm run db:seed               # admin, reference data, demo tourist/guide (password: Demo12345!), a demo service,
                              # a pending city, a pending request and two completed bookings,
                              # stock photos for every demo user and service (seed-images/CREDITS.md)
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
  scripts/               seed.ts, seed-reference.ts (also used by the tests), seed-data.ts,
                         seed-demo-catalog.ts, seed-demo-photos.ts
seed-images/             demo avatars and service photos used by the seed, with CREDITS.md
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
| `assistant` (AI trip assistant, Mastra agent; spec 0004) | | |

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

## Demo

```bash
npm run dev                   # in one terminal
./scripts/demo.sh             # in another: publish → reserve → declined card → retry → contact → reviews → jobs
```

The script needs `curl` and `jq` and a freshly seeded database (it writes the reviews of the seeded completed booking, so a second run stops there). Start over with `npx prisma migrate reset` (drops the dev database, migrates and seeds).

**Test cards** (demo provider, ADR 0005), any future expiry and any CVC:

| Number | Result |
|---|---|
| `4242 4242 4242 4242` | succeeds |
| `4000 0000 0000 9995` | declined: `insufficient_funds` |
| `4000 0000 0000 0002` | declined: `card_declined` |

Deadlines run on real time in the dev server. `POST /api/admin/jobs/run` (admin) runs the five background jobs at once instead of waiting for the 60 s timer.

## API

Base `/api`, JSON, `Authorization: Bearer <accessToken>`. Errors: `{ error: { code, message, details? } }`. A resource the caller may not see is `404`, never `403`. Money is in cents (EUR). Business rules: [spec 0002](../docs/specs/0002-marketplace.md).

### Auth (`/api/auth`)

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/register` | `email, password, firstName, lastName, role: tourist\|guide, phone` (E.164; required for tourists, saved on the profile) | 201 `{ user }` |
| POST | `/login` | `email, password` | 200 `{ accessToken, refreshToken, user }` |
| POST | `/refresh` | `refreshToken` | 200 `{ accessToken, refreshToken }` |
| POST | `/logout` | `refreshToken` | 204 |
| GET | `/me` | — (`Authorization: Bearer`) | 200 `{ user }` |
| POST | `/forgot-password` | `email` | 202 (outside production the link is printed to the server console; in production nothing is sent until there is a real mailer) |
| POST | `/reset-password` | `token, newPassword` | 204 |

Deactivated users can't log in or refresh.

### Marketplace

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/countries`, `/categories` | public | |
| GET | `/cities?query=&countryCode=` | public | approved cities; a Guide also sees their own pending proposals |
| POST | `/cities` | guide | `countryCode, name, latitude, longitude`; `409 CITY_EXISTS` with `details.cityId` |
| GET / PUT | `/profiles/me` | user | bio, languages (ISO 639-1), homeCountryId, avatarFileId, phone (E.164; a tourist can't remove it), hasWhatsapp, hasViber, contactHours, favoriteCategoryIds (max 10, in order; returned as `favoriteCategories`); Guides get `contactComplete` |
| GET | `/users/:id/profile` | public | never contact fields; a Guide's active Services |
| GET | `/users/:id/reviews`, `/services/:id/reviews` | public (token optional) | visibility rules of spec 0002 |
| POST | `/files` | user | multipart `file` + `purpose: avatar\|service_photo\|review_photo` → `{ file: { id, url, thumbnailUrl } }` |
| GET | `/files/:id`, `/files/:id/thumbnail` | public | review photos only once the review is published |
| GET | `/services?cityId=&categoryIds=&date=&guests=&minPrice=&maxPrice=&north=&south=&east=&west=&sort=rating\|price\|soonest&limit=&offset=` | public | map search, active Services only |
| GET | `/guides?cityId=&language=&categoryId=` | public | Guides with an active Service in the city, by rating |
| GET | `/services/:id` | public (token optional) | non-active: owner and Admins only; the owner also gets `subscription` |
| GET | `/services/:id/slots?from=&to=&view=free\|manage` | public (token optional) | free slots; `manage` is the owner's calendar with bookings |
| GET | `/services/mine` | guide | every status |
| POST / PATCH | `/services`, `/services/:id` | guide | draft fields, `categoryIds` (1–5, one theme), `photoFileIds` (≤ 10, in order); city locked after draft |
| POST | `/services/:id/slots` | guide | `startsAt` (one ISO time or an array of 1–24), `repeatWeeks` (1–12 weekly occurrences of each, same local time) |
| DELETE | `/slots/:id` | guide | `409 SLOT_HAS_BOOKING` while a live booking holds it |
| POST | `/services/:id/publish` | guide | `paymentMethodId`; charges the first month; `402 PAYMENT_FAILED`, `409 CITY_NOT_APPROVED`, `409 PROFILE_INCOMPLETE` |
| POST | `/services/:id/pause`, `/services/:id/resume` | guide | |
| POST | `/subscriptions/:id/pay` | guide | past-due only; optional `paymentMethodId` |
| PUT | `/subscriptions/:id/payment-method` | guide | `paymentMethodId` |
| GET / PUT / DELETE | `/favorites`, `/favorites/:serviceId` | tourist | idempotent |
| POST / GET | `/payments/methods` | user | `number, expMonth, expYear, cvc` → only brand, last 4 and expiry are stored |
| PUT / DELETE | `/payments/methods/:id/default`, `/payments/methods/:id` | user | removal refused while a live subscription or unpaid booking uses the card |
| POST | `/bookings` | tourist | `slotId, guestsCount, paymentMethodId`, optional `touristPhone` (defaults to the profile phone); nothing charged; `409 SLOT_TAKEN` |
| GET | `/bookings?role=tourist\|guide&status=` | user | newest first; no contact in lists |
| GET | `/bookings/:id` | participant | `contact` once paid; `review` section; the Guide sees the Tourist's reviews from other Guides |
| POST | `/bookings/:id/accept`, `/bookings/:id/decline` | guide | accept charges at once → `{ booking, payment: { ok, failureCode } }` |
| POST | `/bookings/:id/pay` | tourist | retry a failed payment before `payBy`; optional `paymentMethodId` |
| POST | `/bookings/:id/cancel` | participant | optional `reason` → `{ booking, refunded }` |
| POST | `/bookings/:id/no-show` | participant | within 48 h after the end; opens a report |
| POST | `/bookings/:id/reviews` | participant | `rating` 1–5, `comment`, `photoFileIds` (Tourist, ≤ 5) |
| GET | `/guides/me/earnings` | guide | per booking: total − platform fee, 0 if refunded |
| POST | `/reports` | user | `reason`, `details`, exactly one of `targetUserId\|targetServiceId\|targetReviewId\|targetBookingId` |
| GET | `/admin/cities?status=` | admin | |
| POST | `/admin/cities/:id/approve` \| `merge` \| `reject` | admin | approve: optional `timezone`; merge: `targetCityId` |
| GET | `/admin/reports?status=` | admin | |
| POST | `/admin/reports/:id/resolve` \| `dismiss` | admin | `adminNote`; resolve can `refund: true` for a booking report |
| GET | `/admin/users?query=` | admin | |
| POST | `/admin/users/:id/deactivate` | admin | logs out, archives Services, cancels future bookings with refunds |
| POST | `/admin/services/:id/deactivate` | admin | archived, subscription canceled |
| POST | `/admin/jobs/run` | admin | runs the five jobs → `{ jobs: { name: rowsChanged } }` |
| POST | `/assistant/chat` | user | `messages: [{ role: user\|assistant, content }]` (1–30, last is the user's), optional `cityId` and `location: { latitude, longitude }` → `{ message, services, profileUpdated }`; `503 ASSISTANT_UNAVAILABLE` without `ANTHROPIC_API_KEY`; own rate limit `ASSISTANT_RATE_LIMIT_MAX` |

Behind a reverse proxy (nginx, PaaS) set `TRUST_PROXY` (e.g. `1`), otherwise the rate limit only sees the proxy's IP. The value `true` is rejected because a client could bypass the rate limit via `X-Forwarded-For`.

Protecting new routes:

```ts
router.post('/offers', requireAuth(config), requireRole('guide'), controller.create);
```
