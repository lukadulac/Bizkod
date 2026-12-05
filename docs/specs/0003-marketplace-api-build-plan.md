# Spec 0003: Marketplace API build plan for two backend developers

**Status:** done (all tickets 01–20 built; in the end both tracks were built by one developer, in ticket order) · **Date:** 2026-12-05
**Related:** [Spec 0002](0002-marketplace.md) (business rules, the source of truth) · [database.md](../database.md) · [user-flows.md](../user-flows.md) · [CONTEXT.md](../../CONTEXT.md) · ADR [0001](../adr/0001-node-express-postgres-prisma.md), [0005](../adr/0005-demo-payment-provider.md), [0006](../adr/0006-file-storage.md)
**Tickets:** `.scratch/marketplace-backend/issues/`

## Problem Statement

The marketplace database is built (migration `20261205151654_marketplace`, seed), but the API only has auth. Guides can't publish anything, Tourists can't find or book anything, and the frontend has nothing to call.

Two backend developers have the rest of a 12-hour hackathon to build every API in spec 0002. If they both edit the same files (app wiring, config, error codes, test helpers, `package.json`, the Prisma schema), they lose time to merge conflicts and broken builds. If they build in sequence, half the team waits. We need a split where both can work in parallel from the first hour and merge without conflicts.

## Solution

1. **One short foundation ticket first.** It touches every shared file once: config, error codes, `Clock`, payment and storage providers, all new dependencies, test helpers and factories. It also creates an empty module for every feature and wires all of them into the app and the job runner. After it merges, the shared files are **frozen**.
2. **Two tracks, split by folder, not by layer.** Each developer owns whole modules end to end (route, controller, service, schemas, tests). Nobody edits a file in a module they don't own.
   - **Dev A, supply side:** files, profiles, services (drafts, slots, discovery, favorites), subscriptions.
   - **Dev B, demand side:** auth hardening, locations and categories, payments (cards and the charge core), bookings, reviews, reports, user deactivation.
3. **Tests don't wait for the other track.** Shared factories write rows directly to the database, so Dev B can test bookings against an active Service before Dev A's publish endpoint exists.
4. **Cross-track calls go through contracts set in this spec.** Only three tickets wait on the other track, and each of them comes late in its track.

The business rules don't change. Every rule is in spec 0002; this spec decides **how the work is cut and wired**.

## User Stories

### Guide: profile and contact

1. As a Guide, I want to edit my bio, languages and home country, so that Tourists know who they'd meet.
2. As a Guide, I want to upload a profile photo, so that Tourists can recognize me.
3. As a Guide, I want my old profile photo deleted when I replace it, so that unused photos of me aren't kept.
4. As a Guide, I want to save my phone number, WhatsApp/Viber flags and contact hours, so that paying Tourists can reach me.
5. As a Guide, I want my contact details hidden from my public profile, so that only Tourists who paid can see them.
6. As a Guide, I want an invalid phone number rejected with a clear error, so that Tourists don't get a number that doesn't work.

### Guide: cities

7. As a Guide, I want to search the approved cities, so that I can pick where my Service happens.
8. As a Guide, I want to propose a missing city with a map location, so that I can offer Services there.
9. As a Guide, I want to be told when the city I propose already exists, so that I use the existing one instead of a duplicate.
10. As a Guide, I want to still see the cities I proposed while they're pending, so that I can create drafts in them.

### Guide: services and slots

11. As a Guide, I want to create a Service as a draft with title, description, price per person, duration, max guests, meeting point and categories, so that I can prepare it before paying.
12. As a Guide, I want to attach up to 10 photos to a Service, so that Tourists see what they get.
13. As a Guide, I want to edit my Service, including when it's archived, so that I can fix it before reactivating.
14. As a Guide, I want my city locked once the Service leaves draft, so that Bookings never move to another city.
15. As a Guide, I want a price change to apply to new Bookings only, so that what a Tourist agreed to pay never changes.
16. As a Guide, I want to see all my Services in every status, so that I know what's live, paused or archived.
17. As a Guide, I want to add a Slot with a start time, so that Tourists can book it.
18. As a Guide, I want to repeat a Slot weekly for up to 12 weeks, so that I don't add each one by hand.
19. As a Guide, I want overlapping Slots refused, even across my different Services, so that I'm never double-booked.
20. As a Guide, I want to remove a Slot no one has booked, so that my calendar matches my real availability.
21. As a Guide, I want removing a booked Slot refused, so that a Tourist's reservation isn't silently lost.

### Guide: subscription

22. As a Guide, I want to publish a Service by paying the first month with a saved card, so that it appears on the map.
23. As a Guide, I want publishing refused with a reason when the city isn't approved, there's no photo or my contact is incomplete, so that I know what to fix.
24. As a Guide, I want a failed first payment to leave my Service a draft and show the decline code, so that I can retry with another card.
25. As a Guide, I want my subscription renewed automatically every month, so that my Service stays visible without effort.
26. As a Guide, I want my Service to stay visible while a failed renewal is retried, so that one declined charge doesn't hide me.
27. As a Guide, I want to pay a past-due subscription by hand with another card, so that I can fix it at once.
28. As a Guide, I want to change the card used for renewals, so that the next charge doesn't fail.
29. As a Guide, I want to pause a Service, so that it's hidden and won't renew.
30. As a Guide, I want to resume a paused Service within the paid month, so that I don't pay twice.
31. As a Guide, I want an archived Service reactivated by paying again, so that I keep its reviews and history.

### Tourist: discovery

32. As a Tourist, I want to find active Services in a city on a map, so that I can see what's near me.
33. As a Tourist, I want to filter Services by category, date with a free Slot, number of guests and price, so that I only see what fits my trip.
34. As a Tourist, I want to sort Services by rating, price or soonest Slot, so that I find the best match quickly.
35. As a Tourist, I want every Service card to show the Guide's name, photo, rating and languages, so that I can choose the person.
36. As a Tourist, I want a list of Guides in a city, filtered by language and category and sorted by rating, so that I can choose a person first.
37. As a Tourist, I want to open a Guide's public profile with their active Services and reviews, so that I can decide whether to trust them.
38. As a Tourist, I want to see a Service's free Slots, so that I can pick a time.
39. As a Tourist, I want to save Services as favorites, so that I can come back to them.
40. As a Tourist, I want favorites that are no longer active marked as unavailable, so that I don't try to book them.

### Cards

41. As a User, I want to save a card once, so that I don't type it for every payment.
42. As a User, I want my first card to become the default, and to change the default later, so that payments use the card I expect.
43. As a User, I want to remove a card, so that it's no longer charged.
44. As a User, I want removing a card refused while a live subscription or an unpaid Booking uses it, so that nothing breaks silently.
45. As a User, I want only the brand, last 4 digits and expiry stored, so that my card number can't leak from the platform.

### Tourist: booking and payment

46. As a Tourist, I want to reserve a free Slot for my group with my phone number and a card, without being charged yet, so that the Guide can accept first.
47. As a Tourist, I want to see the total (price per person × guests) and the price frozen at reservation, so that I know what I'll pay.
48. As a Tourist, I want a clear error when someone else reserved the same Slot a moment earlier, so that I pick another one.
49. As a Tourist, I want to be charged automatically when the Guide accepts, so that I don't have to come back to pay.
50. As a Tourist, I want to retry a failed payment with the same or another card within 12 hours, so that I keep my Booking.
51. As a Tourist, I want to see the Guide's phone, WhatsApp/Viber and contact hours once I've paid, so that we can arrange the meeting.
52. As a Tourist, I want to cancel for free before payment, so that I'm not locked in.
53. As a Tourist, I want a full refund when I cancel at least 48 hours before the start, so that early plan changes cost nothing.
54. As a Tourist, I want to see my Bookings by status, so that I know what's pending, paid or done.

### Guide: requests and earnings

55. As a Guide, I want to see a request with the Tourist's rating and the reviews other Guides wrote about them, so that I can decide whether to accept.
56. As a Guide, I want to accept or decline a request within 24 hours, so that Tourists get a quick answer.
57. As a Guide, I want an unanswered request to expire on its own, so that the Slot frees up.
58. As a Guide, I want to see the Tourist's phone once they've paid, so that I can contact them.
59. As a Guide, I want to cancel a paid Booking with a full refund to the Tourist, so that I can handle emergencies honestly.
60. As a Guide, I want to see my earnings per Booking and in total, after commission and refunds, so that I know what I made.

### After the meeting

61. As a participant, I want a paid Booking to become completed when its Slot ends, so that reviews open automatically.
62. As a participant, I want to report a no-show within 48 hours, so that a meeting that didn't happen can't be reviewed or count against me.
63. As a participant, I want to rate the other side 1–5 with a comment within 14 days, so that the next person can trust them.
64. As a Tourist, I want to add up to 5 photos to my review, so that others see what the experience was like.
65. As a participant, I want reviews to stay hidden until both sides write or 14 days pass, so that nobody writes a revenge review.
66. As a Guide, I want reviews of Tourists visible only to Guides and the Tourist concerned, so that Tourists aren't publicly rated.
67. As a User, I want ratings shown as an exact average of published reviews, so that the number is fair.

### Moderation and admin

68. As a User, I want to report a user, Service, review or Booking, so that the Admin can act on abuse.
69. As an Admin, I want to approve, merge or reject proposed cities, so that the city list stays clean.
70. As an Admin, I want a merged city's Services moved to the target city, so that no Guide loses work.
71. As an Admin, I want to see open reports and resolve or dismiss them with a note, so that each complaint is handled and recorded.
72. As an Admin, I want to dismiss a no-show report and reopen reviews, or resolve it and optionally refund the Tourist, so that the outcome is fair.
73. As an Admin, I want to deactivate a Service, so that inappropriate offers disappear.
74. As an Admin, I want to deactivate a User, logging them out, archiving their Services and canceling their future Bookings with refunds, so that a bad actor is removed without losing history.
75. As a deactivated User, I want login and token refresh refused, so that the deactivation takes effect.
76. As an Admin, I want to run all background jobs on demand, so that the demo can show expiry, completion, renewal and review publishing without waiting.

### Platform and team

77. As the platform, I want unused uploads deleted after 24 hours, so that storage only holds what is used.
78. As the platform, I want photos re-encoded without EXIF/GPS, so that a photo of a home doesn't reveal its address.
79. As the platform, I want every charge attempt recorded and charged at most once per key, so that a retry never charges twice.
80. As a backend developer, I want to own whole modules, so that I can merge without conflicts.
81. As a backend developer, I want factories that create Services, Slots, cards and Bookings in any state, so that I can test my module without waiting for the other track.
82. As a backend developer, I want a fake clock and the demo payment provider in tests, so that I can test deadlines and failed payments in a predictable way.

## Implementation Decisions

### Ownership

| Developer | Owns these modules (route, controller, service, schemas, jobs, tests) |
|---|---|
| **Foundation** (Dev A, first) | App wiring, config, error codes, `Clock`, the payment and storage providers, the job runner and `POST /admin/jobs/run`, test helpers and shared factories, `package.json` |
| **Dev A, supply side** | `files`, `profiles`, `services` (services, photos, slots, discovery, guide list, favorites, admin service deactivation), `subscriptions` |
| **Dev B, demand side** | `auth` (deactivated-user check only), `locations` (countries, cities, admin city decisions), `categories`, `payments` (cards, charge and refund core), `bookings` (including earnings), `reviews`, `reports` (including admin report handling), `users` (admin user deactivation) |

- **Admin endpoints live in the module that owns the data.** For example, `/admin/cities` is in `locations` and `/admin/services/:id/deactivate` is in `services`. There's no shared `admin` module that both developers would edit.
- **Tables aren't owned, files are.** A module may read any table. It may write another module's table only where spec 0002 says it happens in the same transaction: city merge moves `services.city_id`, review publishing updates `services.rating_*` and `profiles.rating_*`, and reserving reads `profiles` and `payment_methods`.
- **Frozen after foundation:** app composition, config schema and env examples, error codes, `Clock`, providers, job runner, shared test helpers and factories, `package.json` and the lockfile, the Prisma schema and migrations, and every doc (README, specs, `database.md`). A missing shared piece is a short "chore" PR merged first, which the other developer pulls before going on. Doc updates wait for the last ticket.

### Module shape and wiring (no conflicts in app wiring)

- Every module exposes the same shape, and foundation creates an empty one for each:

  ```ts
  // Decision shape (no prototype yet)
  interface AppContext {
    prisma: PrismaClient; config: Config; clock: Clock;
    paymentProvider: PaymentProvider; storage: StorageProvider;
    mailer: Mailer; background: BackgroundTasks;
  }
  interface FeatureModule {
    router?: (ctx: AppContext) => Router;                       // mounted under /api
    jobs?: Record<string, (ctx: AppContext) => Promise<number>>; // returns rows affected
  }
  ```
- The app builds one `AppContext` and mounts every module's router from a fixed list written once in foundation. Modules call each other's services by importing the other module's factory and calling it with the same context. Services are stateless over `ctx`, so wiring never changes when a module gains a dependency.
- The job runner has a fixed list of the five jobs from spec 0002. Each points at a job function in its owner's module; foundation creates them as no-ops. `POST /api/admin/jobs/run` runs them in a fixed order (expire bookings, complete bookings, renew subscriptions, publish due reviews, clean up pending files) and returns a count per job. The interval timer uses `JOBS_INTERVAL_SECONDS`; `0` turns it off.

### Contracts between the tracks

The signatures are set here so the waiting side knows what to call. Owners may add optional fields but must not remove these.

```ts
// payments module (Dev B): used by subscriptions (Dev A)
chargeOnce(input: {
  payerId: string; paymentMethodId: string; amount: number; currency: string;
  purpose: 'booking' | 'subscription'; bookingId?: string; subscriptionId?: string;
  periodStart?: Date; periodEnd?: Date; idempotencyKey: string;
}, tx?): Promise<{ payment: Payment; ok: boolean; failureCode?: string }>
refundPayment(input: { paymentId: string; initiatedBy: Actor; reason?: string }): Promise<Refund>
assertUsableCard(userId: string, paymentMethodId: string): Promise<PaymentMethod> // 404 / INVALID_STATE

// files module (Dev A): used by reviews (Dev B)
attachFiles(tx, input: { ownerId: string; fileIds: string[]; purpose: FilePurpose }): Promise<File[]>
fileUrls(file: File): { url: string; thumbnailUrl: string }

// services + subscriptions modules (Dev A): used by user deactivation (Dev B)
archiveAllForGuide(tx, guideId: string): Promise<void> // archives Services, cancels live subscriptions without renewal
```

- `chargeOnce` writes the `pending` payment row first, calls the provider **outside** any transaction, then marks the row `succeeded` or `failed` (spec 0002, "Accept"). Callers update their own rows (Booking, subscription) based on `ok`.
- Booking cancellation and refunds stay inside `bookings`. User deactivation calls the bookings service directly, because both are Dev B's.

### Foundation contents

- **Config:** every variable from spec 0002 "Configuration", validated with zod, added to both env examples (test: `JOBS_INTERVAL_SECONDS=0`).
- **Error codes:** every new code from spec 0002, plus `Errors` helpers for the common ones (`invalidState`, `deadlinePassed`, `paymentFailed(failureCode)`).
- **`Clock`:** `now()`. A system clock in the server; a `FakeClock` with `set`/`advance` in tests. Marketplace code never calls `Date.now()` or `new Date()` for business time. Auth stays as it is.
- **`PaymentProvider` + `DemoPaymentProvider`:** `createPaymentMethod(card)`, `charge({ token, amount, currency, idempotencyKey })`, `refund({ providerPaymentId, amount, idempotencyKey })`, with the test cards from ADR 0005. A repeated idempotency key returns the first result. The provider never logs card numbers.
- **`StorageProvider`:** `put`, `getStream`, `delete`, `publicUrl`, with `LocalDiskStorage` and `InMemoryStorage` (tests).
- **Dependencies:** `multer`, `sharp`, `file-type` and their types, installed once.
- **Module skeletons:** every module above with an empty router (and its job function for job owners), so each developer only fills files that already exist in their own folders.
- **Role guard for marketplace routes:** reuse `requireAuth` and `requireRole`. Resources the caller may not see return **404**.

### Testing infrastructure (foundation)

- `buildTestApp` also takes `clock`, `paymentProvider` and `storage`, defaulting to `FakeClock`, `DemoPaymentProvider` and `InMemoryStorage`.
- `resetDb` truncates all user-generated data and leaves reference data (countries, approved seeded cities, categories, the monthly plan) in place. `TRUNCATE users CASCADE` also wipes `cities` (they reference `users`), so reset must restore the seeded cities, or truncate an explicit table list and delete only non-seeded cities.
- Reference data is seeded once in global setup, using the same seed-data module as the dev seed.
- **Shared factories**, which write rows directly through Prisma (not through the API):
  - `createUser(role, overrides)` returns the user and an access token;
  - `createProfile(userId, { contactComplete })`;
  - `createCard(userId, 'success' | 'insufficient_funds' | 'declined')`, which goes through the demo provider so the token matches the card;
  - `createService(guideId, { status, cityId, withSubscription })`;
  - `createSlot(serviceId, { startsAt })`;
  - `createBooking({ slotId, touristId, status, ... })`, which fills the timestamps each status's CHECK constraints require;
  - `createPendingCity(guideId)`.
- After foundation, the shared factories are frozen. Each developer adds helpers in their own track file (supply or demand).

### Branching and merging

- One branch and one PR per ticket, from `main`. Rebase on `main` before opening a PR; with folder ownership the rebase should be clean.
- The three cross-track tickets (09, 17, 19) start only after the ticket that blocks them is merged.
- Schema changes are avoided. If one is unavoidable, the developer announces it, makes a migration-only PR, gets it merged, and the other developer pulls and runs `npm run db:migrate` before continuing.

## Testing Decisions

- **One seam: the HTTP API**, same as spec 0001. Tests go through `buildTestApp()` with supertest against the real Postgres test database. Jobs are tested through `POST /api/admin/jobs/run` with an admin token, not by calling job functions directly.
- **A good test** sets up state with factories, makes one or more HTTP calls, and checks status codes, response bodies and, where the rule is about persisted state (refund row created, payment row kept on failure), the database rows. It never mocks our own services and never checks internal function calls.
- **Time** is moved with `FakeClock` (deadlines, renewals, review windows), never with sleeps.
- **Payments** use the demo test cards to produce success, `insufficient_funds` and `card_declined`.
- **Coverage per ticket** is listed in each ticket's acceptance criteria. Together they cover the minimum list in spec 0002 "Testing Decisions".
- **Prior art:** the auth integration tests (register, refresh rotation and theft, expiry with fake timers, rate limit) and their helper `buildTestApp`.
- Test files follow module ownership: one test file per module, owned by the module's developer. The test database is shared, and files run one at a time, as now.

## Out of Scope

- Everything spec 0002 lists as out of scope (chat, real payments and payouts, partial refunds, notifications, verification, and so on).
- Frontend integration. The frontend team works from the API table in spec 0002.
- A separate job worker process; jobs run in the API process as spec 0002 says.
- GDPR export and anonymization.
- OpenAPI generation (nice to have after the last ticket).

## Further Notes

- **Dev A carries more work at the start (foundation plus files and image processing), Dev B more at the end (the booking state machine).** The ticket list is ordered so neither should wait. While foundation is in progress, Dev B does ticket 02, which only touches auth, and reviews the foundation PR.
- **Cross-track tickets and their slack:** ticket 09 (publish, Dev A) waits for 04 (charge core, Dev B), which is early in Dev B's track. Ticket 17 (review photos, Dev B) waits for 05 (files), early in Dev A's track. Ticket 19 (user deactivation, Dev B) waits for 11 (Dev A), near the end of both tracks.
- **If time runs short,** these tickets can be dropped without breaking anything else: 17 (review photos), 19 (user deactivation), the renewal part of 11, and 18 (reports). The demo path is 01 → 05 → 07 → 08 → 09 → 10 on Dev A's side, and 04 → 12 → 13 → 15 → 16 on Dev B's.
