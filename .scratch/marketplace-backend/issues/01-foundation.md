# 01: Foundation: shared wiring, providers, test kit

**Owner:** Dev A (Dev B reviews the PR)

**What to build:** Everything both tracks share, built once so that after this merges neither developer edits a shared file. When it's done, the API starts with an empty router for every marketplace module, `POST /api/admin/jobs/run` runs five no-op jobs, and tests can build an app with a fake clock, the demo payment provider and in-memory storage, then set up any marketplace state with factories. See spec 0003, "Foundation contents" and "Testing infrastructure".

**Blocked by:** None (can start immediately)

**Status:** done (PR pending review by Dev B)

- [x] Every config variable from spec 0002 "Configuration" is validated at startup and listed in both env examples (`JOBS_INTERVAL_SECONDS=0` for tests)
- [x] Every new error code from spec 0002 exists, with helpers for `INVALID_STATE`, `DEADLINE_PASSED` and `PAYMENT_FAILED` (with `details.failureCode`)
- [x] `Clock` (system and fake) is part of the app context; `FakeClock` can `set` and `advance`
- [x] `PaymentProvider` and `DemoPaymentProvider` follow ADR 0005: `4242…` succeeds, `…9995` fails with `insufficient_funds`, `…0002` fails with `card_declined`; a repeated idempotency key returns the first result; card numbers never reach logs
- [x] `StorageProvider` with local-disk and in-memory implementations (ADR 0006)
- [x] `multer`, `sharp` and `file-type` are installed; no other track touches `package.json` afterwards
- [x] An empty module exists for files, profiles, services, subscriptions, locations, categories, payments, bookings, reviews, reports and users, each mounted under `/api` from one fixed list
- [x] The job runner calls five no-op job functions in the owning modules in the order from spec 0003; `POST /api/admin/jobs/run` (admin only) returns a count per job; the interval timer is off when the interval is `0`
- [x] `buildTestApp` accepts and defaults `clock`, `paymentProvider` and `storage`
- [x] `resetDb` clears user data but keeps countries, seeded approved cities, categories and the monthly plan (watch out: `TRUNCATE users CASCADE` also wipes `cities`)
- [x] Shared factories: `createUser` (returns an access token), `createProfile`, `createCard`, `createService` (any status, optional live subscription), `createSlot`, `createBooking` (any status, with the timestamps the CHECK constraints need), `createPendingCity`
- [x] Tests cover: jobs endpoint 403 for non-admins and 200 with counts for the admin; each factory produces a row the database accepts in every status; the existing auth tests still pass
