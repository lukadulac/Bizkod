# Spec 0002 — Marketplace: services, slots, bookings, payments, reviews

**Status:** implemented (database, API, jobs and tests; see "Implementation notes") · **Date:** 2026-12-05
**Related:** [user-flows.md](../user-flows.md) · [database.md](../database.md) · [CONTEXT.md](../../CONTEXT.md) · [ADR 0005](../adr/0005-demo-payment-provider.md) (payments) · [ADR 0006](../adr/0006-file-storage.md) (files) · [Spec 0001](0001-auth.md) (auth)

## Problem Statement

Users can register and log in (spec 0001), but there is nothing to do yet. Guides need to publish what they offer in a city and pay to stay visible. Tourists need to find those offers, reserve a time, pay safely, and get in touch with the guide. Both sides need a way to trust each other before meeting a stranger.

## Solution

- A Guide publishes **Services** in a **City**, tagged with **Categories**, with photos and bookable **Slots**. Each Service has a **monthly Subscription** (€9.99); if it isn't paid, the Service is **archived**, never deleted.
- A Tourist finds Services on a **map** (or Guides in a **list**), reserves a Slot, and is **charged automatically when the Guide accepts**. Payment **reveals both sides' phone numbers** (and the Guide's WhatsApp/Viber). There is no chat.
- After the meeting, both sides **review each other** (blind for 14 days). Guides see what other guides said about a Tourist before accepting.
- Payments run through a **demo provider** shaped like Stripe (ADR 0005). Images go through one **files** module (ADR 0006).

The step-by-step user view is in [user-flows.md](../user-flows.md). This spec holds the exact rules.

## Implementation Decisions

### Modules

Same layering as auth (ADR 0001): `route → controller → service`, one folder per module in `backend/src/modules/`.

| Module | Owns tables | Depends on |
|---|---|---|
| `locations` | `countries`, `cities` | |
| `categories` | `categories` | |
| `profiles` | `profiles` | `files` |
| `files` | `files` | `StorageProvider` |
| `services` | `services`, `service_categories`, `service_photos`, `service_slots`, `favorites` | `locations`, `files` |
| `payments` | `payment_methods`, `payments`, `refunds`, `payment_events` | `PaymentProvider` |
| `subscriptions` | `subscription_plans`, `service_subscriptions` | `services`, `payments` |
| `bookings` | `bookings` | `services`, `payments`, `profiles` |
| `reviews` | `reviews`, `review_photos` | `bookings`, `files` |
| `reports` | `reports` | `bookings` |
| `admin` | (uses the services above) | all |
| `jobs` | (no tables) | `bookings`, `subscriptions`, `reviews`, `files` |

New shared pieces next to the existing ones (`Mailer`, `AppError`):
- `PaymentProvider` + `DemoPaymentProvider` (ADR 0005), `StorageProvider` + `LocalDiskStorage` (ADR 0006).
- `Clock` (`now(): Date`), injected like `Mailer`, so tests can move time forward to check deadlines and jobs.
- `lib/slug.ts` (already added) for city slugs.

### Locations

- `GET /cities?query=&countryCode=` returns **approved** cities only. Guides also see the cities they proposed that are still pending.
- **Propose a city** (Guide): country code, name (1–100 chars), latitude, longitude. The slug is computed from the name. If a city with that slug exists in that country, return `409 CITY_EXISTS` with its id instead of creating a duplicate. A new city is `pending`, with `timezone` taken from the country's default (may be empty).
- **Admin decides:**
  - *approve*: sets `approved`; requires a time zone (the admin enters it if the country has no default);
  - *merge* into an approved city: in one transaction, every Service in the pending city moves to the target city, and the city becomes `merged` with `merged_into_id`;
  - *reject*: sets `rejected`. Services in it stay drafts; the guide must pick another city.
- A Service can be **created** in a pending city, but **published** only in an approved one.

### Profiles

- Every User gets a profile row on first edit (`PUT /profiles/me`).
- Public view (`GET /users/:id/profile`): name, photo, bio, languages, home country, rating average and count, and for Guides their active Services. **Never** phone, WhatsApp/Viber flags or contact hours.
- A Guide's contact is **complete** when `phone` is set and at least one of `has_whatsapp` / `has_viber` is true. Publishing a Service requires a complete contact.
- Phone numbers are validated as E.164 (`+` and 7–15 digits).
- A **Tourist always has a phone number**: it is required at sign-up and can be changed but not removed (`phone: null` is a 400). The app prefills it on every reservation.
- Replacing the avatar deletes the old file.

### Files

Rules in ADR 0006. Limits: 5 MB per upload, JPEG/PNG/WebP/HEIC only, 1 avatar, 10 photos per Service, 5 per Review. A caller can only attach files they own, with the matching `purpose`, not already attached elsewhere.

### Services

**Create / edit** (Guide, own Services only):

| Field | Rule |
|---|---|
| `title` | 5–120 chars |
| `description` | 20–5000 chars |
| `priceAmount` | Cents **per Booking** (the same for any number of guests), €1–€1000 (100–100000) |
| `durationMinutes` | 15–1440 |
| `maxGuests` | 1–50 |
| `categoryIds` | 1–5 categories, at least one with `kind = theme` |
| `meetingPoint`, `latitude`, `longitude` | Required; coordinates valid |
| `cityId` | Not `rejected` or `merged`. Can be changed only while the Service is a draft |
| `photoFileIds` | 0–10 on create; at least 1 to publish |

- A price change applies to new Bookings only (Bookings copy the price).
- Archived Services can be edited (to prepare them for reactivation). They can't be deleted, in any status.

**Statuses** (`draft → active ⇄ paused → archived → active`):

| Action | Allowed from | Result |
|---|---|---|
| Publish | `draft`, `archived` | Charges the first month; on success `active` (see Subscriptions) |
| Pause | `active` | `paused`; the subscription won't renew (`cancel_at_period_end = true`) |
| Resume | `paused`, while the paid period hasn't ended | `active`; renewal back on |
| Archive (system) | `active`, `paused` | When the subscription expires or is canceled at period end |
| Archive (admin) | any | Admin deactivation |

**Visibility:** public search and `GET /services/:id` for others show **`active` only**. The owner and admins see every status. Archived and paused Services keep their page for people who booked them (via the Booking).

**Search** `GET /services`: `cityId` (required), `categoryIds`, `date` (has a free Slot on that local date in the city's time zone), `guests` (≤ `max_guests`), `minPrice`, `maxPrice`, map bounds (`north,south,east,west`), `sort` (`rating | price | soonest`). Each result includes the Guide block (name, avatar, rating, languages).

**Guide list** `GET /guides?cityId=&language=&categoryId=&sort=rating`: Guides with **at least one active Service** in that city, not deactivated. Each row: name, avatar, languages, rating, number of active Services in the city.

**Favorites:** `PUT /favorites/:serviceId` and `DELETE /favorites/:serviceId` (Tourist; idempotent). The list shows only Services that are still active, plus a note for the ones that aren't.

### Slots

- `POST /services/:id/slots` with `startsAt` (one start, or an array of 1–24 distinct starts, e.g. several times on one day) and optional `repeatWeeks` (1–12), applied to each start. `endsAt = startsAt + durationMinutes`. The request fails as a whole if any Slot overlaps another (including one from the same request).
- Rules: `startsAt` in the future; Service not archived; at most 200 future Slots per Service.
- **Overlap:** a Guide can't have two live Slots that overlap in time, across all their Services. Enforced by the database (exclusion constraint); the API maps it to `409 SLOT_OVERLAP`.
- **Remove** `DELETE /slots/:id`: refused with `409 SLOT_HAS_BOOKING` if a Booking in `pending`, `payment_failed` or `paid` points to it. Otherwise `removed_at` is set; the row stays.
- A Slot is **free** when: not removed, starts at least `BOOKING_MIN_LEAD_HOURS` (2 h) from now, and no live Booking points to it.

### Bookings

**Reserve** `POST /bookings` (Tourist): `slotId`, `guestsCount`, `paymentMethodId`, optional `touristPhone` (defaults to the phone on the Tourist's profile; the app doesn't ask for it).
- The Slot is free, its Service is `active`, the Guide isn't deactivated.
- `1 ≤ guestsCount ≤ maxGuests`. `touristPhone` is E.164; without one and with no phone on the profile the reservation is a 400.
- The card belongs to the Tourist, isn't detached and isn't expired.
- The price is copied: `unit_price_amount = price_amount`, `total_amount = unit` (the number of guests doesn't change the price), `commission_bps = COMMISSION_BPS` (1000), `platform_fee_amount = round(total × bps / 10000)` (half up).
- `respond_by = min(now + 24 h, slot start)`. Status `pending`. **Nothing is charged yet.**
- Two Tourists reserving the same Slot at once: the database's partial unique index lets one through; the other gets `409 SLOT_TAKEN`.

**Guide's view of a request** includes the Tourist's name, avatar, home country, languages, rating (from guide reviews) and the **published `guide_to_tourist` reviews** about them.

**Accept** `POST /bookings/:id/accept` (the Booking's Guide): status `pending` and `now < respond_by`.
1. Set `accepted_at`. Create a `payments` row (`pending`, idempotency key `booking:<id>:attempt:<n>`).
2. Charge the booking's card for `total_amount` through the provider.
3. **Success:** payment `succeeded`; booking `paid`, `paid_at`. Contacts are revealed.
4. **Failure:** payment `failed` with `failure_code`; booking `payment_failed`, `pay_by = min(now + 12 h, slot start)`.

The provider call happens **outside** a database transaction. The `pending` payment row is written first and updated after, so a crash in between leaves a visible `pending` attempt, never a silent charge.

**Decline** `POST /bookings/:id/decline` (Guide): from `pending` → `declined`. The Slot is free again.

**Retry payment** `POST /bookings/:id/pay` (Tourist): from `payment_failed` and `now < pay_by`, optionally with another of their cards (which becomes the booking's card). A new payment attempt as in Accept. Success → `paid`; failure → stays `payment_failed` (the deadline doesn't move).

**Cancel** `POST /bookings/:id/cancel` (Tourist or Guide, optional `reason`):

| Status | Who | Refund | Result |
|---|---|---|---|
| `pending`, `payment_failed` | either | nothing was charged | `canceled` |
| `paid`, ≥ 48 h before start | Tourist | full | `canceled`, refund, payment `refunded` |
| `paid`, < 48 h before start | Tourist | none | `canceled` |
| `paid`, any time | Guide | full | `canceled`, refund; `canceled_by = guide` is kept as a reliability signal |
| `paid` | Admin | full or none (admin chooses) | `canceled` |

Refunds go through the provider with their own idempotency key (`refund:<paymentId>`). Only full refunds exist in this version.

**Contact reveal.** `GET /bookings/:id` (participants only) includes a `contact` block when the status is `paid`, or `completed` until 14 days after the Slot ends:
- the Tourist sees the Guide's `phone`, `has_whatsapp`, `has_viber`, `contact_hours`;
- the Guide sees the Tourist's `tourist_phone`.
No other endpoint returns these fields.

**Completion (job):** a `paid` Booking whose Slot has ended becomes `completed`.

**No-show** `POST /bookings/:id/no-show` (either participant): from `completed`, within 48 h after the Slot ends. Creates a Report (`reason = no_show`, target = the booking) and sets the booking to `no_show`. Reviews for it are blocked, and unpublished ones stay hidden. The admin resolves it:
- *dismiss*: booking back to `completed`, reviews allowed again (the window is unchanged);
- *resolve*: stays `no_show`; the admin may refund the Tourist.

**Lists:** `GET /bookings?role=tourist|guide&status=` returns the caller's bookings, newest first.

**Guide earnings** `GET /guides/me/earnings`: for each booking with a successful, non-refunded payment: `total_amount − platform_fee_amount`; plus the total. Refunded bookings count as 0.

### Subscriptions

**Publish** `POST /services/:id/publish` (Guide) with `paymentMethodId`:
- Requires: Service in `draft` or `archived`, city `approved`, at least 1 photo, complete Guide contact, Guide not deactivated, no live subscription.
- Charges the plan price (`period_start = now`, `period_end = now + 1 month`). On success, in one transaction: create `service_subscriptions` (`active`, price copied, `next_charge_at = period_end`), link the payment, set the Service `active` (first time: `published_at`).
- On failure: `402 PAYMENT_FAILED` with the decline code; nothing else changes.

**Renewal (job):**
- `active`, `cancel_at_period_end = false`, `next_charge_at ≤ now` → charge the next period (`period_start = current_period_end`).
  - Success: advance `current_period_start/end`, `next_charge_at = new end`.
  - Failure: `past_due`, `next_charge_at = now + 24 h`. **The Service stays visible.**
- `past_due`, `next_charge_at ≤ now` → retry the same period.
  - Success: back to `active`; the period continues from where it was due (no free days).
  - Failure and `now ≥ current_period_end + 3 days`: `expired`, `ended_at`; the Service is **archived**.
  - Failure otherwise: `next_charge_at = now + 24 h`.
- `active`, `cancel_at_period_end = true`, `current_period_end ≤ now` → `canceled`, `ended_at`; the (paused) Service is **archived**.

**Pay now** `POST /subscriptions/:id/pay` (Guide) with any of their cards: for a `past_due` subscription, same as a successful retry.

**Change card** `PUT /subscriptions/:id/payment-method`.

**Reactivating** an archived Service is a new Publish, which creates a new subscription row. Old rows stay as history.

**Archived Services and existing Bookings:** archiving only hides the Service and blocks new reservations. Bookings that are already `paid` still happen. `pending` and `payment_failed` ones can still be accepted, paid or canceled as usual.

### Payments

- `POST /payments/methods` (any User): card details go to the provider, which returns a token. Store the token, brand, last 4 and expiry. The first card becomes the default.
- `GET /payments/methods`, `PUT /payments/methods/:id/default`, `DELETE /payments/methods/:id` (sets `detached_at`; refused if a live subscription or an unpaid booking uses it).
- Demo test cards and their results: ADR 0005.
- Every attempt is a row; failed rows are never updated into successful ones.
- The provider's events are logged in `payment_events` (idempotent by `provider_event_id`).
- **Never logged:** card numbers, CVC, full tokens.

### Reviews

**Write** `POST /bookings/:id/reviews` (a participant): `rating` (integer 1–5), `comment` (optional, ≤ 2000 chars), `photoFileIds` (Tourist only, ≤ 5).
- The booking is `completed`, and `now < slot end + 14 days`.
- One review per side (`unique(booking_id, direction)`); `direction` and `subject_id` come from the caller's role in the booking.
- No editing and no deleting by users.

**Blind publishing:**
- When the second side submits, **both** reviews get `published_at = now`.
- The `publishDueReviews` job publishes reviews whose window has closed (the other side never wrote one).
- On publish, in the same transaction: add the rating to the subject's `profiles.rating_sum/count`, and for `tourist_to_guide` also to the Service's.

**Who sees what:**

| Review | Visible to |
|---|---|
| `tourist_to_guide`, published | Everyone (Guide profile, Service page) |
| `guide_to_tourist`, published | Guides, and the Tourist it is about |
| Any, not yet published | Only its author |

### Reports and admin

- `POST /reports` (any User): `reason`, optional `details` (≤ 2000), exactly one target (user, service, review or booking). Rate-limited.
- Admin: `GET /admin/reports?status=open`, `POST /admin/reports/:id/resolve|dismiss` with `adminNote`.
- **Deactivate a User** (admin): sets `deactivated_at`; deletes their refresh tokens (they're logged out within ≤ 15 min, the access token TTL); archives their Services and cancels the subscriptions without renewal. Their future live Bookings are canceled (`canceled_by = admin`), with a full refund for paid ones. Login and refresh refuse deactivated users.
- **Deactivate a Service** (admin): archived and the subscription canceled; existing paid Bookings still happen unless the admin cancels them.
- **Cities:** approve, merge or reject (see Locations).

### Jobs

One module, `backend/src/jobs/`. Each job is idempotent and uses conditional updates (`updateMany … where status = …`), so running it twice or alongside a user action is safe.

| Job | What |
|---|---|
| `expireBookings` | `pending` past `respond_by` → `expired`; `payment_failed` past `pay_by` → `expired` (`canceled_by` stays null; `expired_at` set) |
| `completeBookings` | `paid` with slot ended → `completed` |
| `renewSubscriptions` | Renewals, retries, expiry and cancellation at period end (see Subscriptions) |
| `publishDueReviews` | Publishes reviews whose 14-day window has closed |
| `cleanupPendingFiles` | Deletes `pending` files older than 24 h (storage object and row) |

They run every `JOBS_INTERVAL_SECONDS` (60) in the API process. For the demo, `POST /api/admin/jobs/run` runs all of them at once. With more than one server instance they would move to a single scheduled worker.

### Configuration

New env variables, validated with zod at startup like the existing ones:

| Variable | Default | Meaning |
|---|---|---|
| `COMMISSION_BPS` | `1000` | Platform commission, basis points (10%) |
| `BOOKING_RESPOND_HOURS` | `24` | Time the Guide has to answer |
| `BOOKING_PAY_RETRY_HOURS` | `12` | Time the Tourist has to pay after a failed charge |
| `BOOKING_MIN_LEAD_HOURS` | `2` | Earliest a slot can be reserved before it starts |
| `FREE_CANCELLATION_HOURS` | `48` | Tourist gets a full refund if canceling at least this early |
| `SUBSCRIPTION_GRACE_DAYS` | `3` | Unpaid days before a Service is archived |
| `SUBSCRIPTION_RETRY_HOURS` | `24` | Time between renewal retries |
| `NO_SHOW_REPORT_HOURS` | `48` | Window to report a no-show |
| `REVIEW_WINDOW_DAYS` | `14` | Window to write a review; also how long contacts stay visible after the meeting |
| `UPLOAD_MAX_BYTES` | `5242880` | 5 MB |
| `PENDING_FILE_TTL_HOURS` | `24` | Unattached uploads are deleted after this |
| `STORAGE_DRIVER` / `STORAGE_LOCAL_DIR` | `local` / `uploads` | ADR 0006 |
| `PAYMENT_PROVIDER` | `demo` | ADR 0005 |
| `JOBS_INTERVAL_SECONDS` | `60` | Job runner interval; `0` disables it (tests) |

The plan price (€9.99) is data in `subscription_plans`, not config.

### API summary

Base `/api`, JSON, Bearer auth, errors `{ error: { code, message, details? } }` as in spec 0001.

| Method | Path | Who |
|---|---|---|
| GET | `/countries`, `/cities`, `/categories` | public |
| POST | `/cities` | guide |
| GET / PUT | `/profiles/me` | user |
| GET | `/users/:id/profile` | public |
| POST | `/files` | user |
| GET | `/services`, `/services/:id`, `/guides` | public |
| GET | `/services/mine` | guide |
| POST / PATCH | `/services`, `/services/:id` | guide |
| POST | `/services/:id/publish`, `/pause`, `/resume` | guide |
| POST / DELETE | `/services/:id/slots`, `/slots/:id` | guide |
| PUT / DELETE / GET | `/favorites/:serviceId`, `/favorites` | tourist |
| POST / GET / PUT / DELETE | `/payments/methods…` | user |
| POST / PUT | `/subscriptions/:id/pay`, `/subscriptions/:id/payment-method` | guide |
| POST | `/bookings` | tourist |
| GET | `/bookings`, `/bookings/:id` | participant |
| POST | `/bookings/:id/accept`, `/decline` | guide |
| POST | `/bookings/:id/pay` | tourist |
| POST | `/bookings/:id/cancel`, `/no-show` | participant |
| POST | `/bookings/:id/reviews` | participant |
| GET | `/users/:id/reviews`, `/services/:id/reviews` | per visibility rules |
| GET | `/guides/me/earnings` | guide |
| POST | `/reports` | user |
| GET / POST | `/admin/cities…`, `/admin/reports…`, `/admin/users/:id/deactivate`, `/admin/services/:id/deactivate`, `/admin/jobs/run` | admin |

**New error codes:** `NOT_FOUND` (404), `INVALID_STATE` (409, action not allowed in the current status), `DEADLINE_PASSED` (409), `SLOT_TAKEN` (409), `SLOT_OVERLAP` (409), `SLOT_HAS_BOOKING` (409), `CITY_EXISTS` (409), `CITY_NOT_APPROVED` (409), `PROFILE_INCOMPLETE` (409), `LIMIT_REACHED` (409), `PAYMENT_FAILED` (402, with `details.failureCode`), `UNSUPPORTED_FILE_TYPE` (415), `FILE_TOO_LARGE` (413).

A resource the caller may not see returns **404, not 403**, so ids of other people's bookings or drafts can't be probed.

### Privacy and data

- Contact data (Guide phone and messengers, Tourist phone) appears only in the `contact` block of a paid booking, to its two participants, for a limited time.
- The phone a Tourist reserves with is stored per booking (`tourist_phone`); the profile keeps their current number, private, to prefill the next reservation.
- Photos are stripped of EXIF/GPS before storage.
- No card data is stored; no contact data or tokens in logs.
- Users and history rows are never deleted; GDPR erasure would anonymize the user row (name, email, phone, avatar) and keep the history. That is the next step after this spec.

## Testing Decisions

- **Same seam as spec 0001: the HTTP API**, through `createApp()`, Vitest and supertest, on the real Postgres test database. `DemoPaymentProvider` and an in-memory `StorageProvider` are injected like `InMemoryMailer`. A fake `Clock` moves time to test deadlines and jobs.
- `resetDb()` truncates user data from an explicit table list and keeps reference data (countries, seeded cities, categories, plan), which is seeded once per run.
- Minimum coverage:
  - Services: create as draft; publish fails without photo, contact or approved city; publish with the success card → active and visible; with the insufficient-funds card → 402 and still draft.
  - Slots: overlapping slot → 409; removing a booked slot → 409.
  - Bookings: reserve → pending, nothing charged; two reservations on one slot → one 409; accept with the success card → paid and the contact appears; with a failing card → payment_failed, retry with another card → paid; decline frees the slot; `respond_by` passes → expired.
  - Cancellation: tourist ≥ 48 h → refund; < 48 h → no refund; guide → refund.
  - Contact: absent before payment, present after, absent for third parties.
  - Subscriptions: renewal fails → past_due and still visible; 3 days later → expired and archived; pause → archived at period end; reactivate → new subscription row.
  - Reviews: refused before completion; blind until both sides write; published after 14 days; rating aggregates updated; guide reviews hidden from other tourists.
  - Files: wrong type → 415; too large → 413; someone else's file → 404; EXIF removed.
  - Admin: city merge moves services; deactivated user can't log in and their services are archived.

## Out of Scope

- Chat, custom offers, recommendations and interest profiles (see `CONTEXT.md`, "Not in this version").
- Real payments, 3-D Secure, payouts to guides, invoices and VAT.
- Partial refunds, disputes and chargebacks.
- Guide identity verification and badges.
- Push and email notifications.
- Weekly recurring schedules, group slots, instant booking.
- Editing or replying to reviews.
- Currencies other than EUR, and price localization.
- GDPR export and anonymization endpoints.

## Implementation notes

Everything in this spec is built (tickets 01–20 in `.scratch/marketplace-backend/`), with 179 integration tests. Nothing was dropped. Decisions made while building:

- **Failed first payment on publish.** A payment row must point at a subscription (`payments_target_check`), so publishing writes the subscription before charging. If the charge fails, that row ends as `expired` (kept as history with its failed payment) and the Service is unchanged.
- **`repeatWeeks`** is the number of weekly occurrences including the first (1–12), each at the same local time in the city's time zone (DST-safe).
- **Files are served by id** (`/api/files/:id`, `/api/files/:id/thumbnail`), so the review-photo rule can be checked on every request.
- **HEIC:** accepted by the type check, but the prebuilt `sharp` can't decode HEVC-encoded HEIC, so those uploads get `415`. The app should send JPEG (`expo-image-picker` can convert).
- **Contacts** appear only on `GET /bookings/:id`; booking lists leave the `contact` block out.
- **Extra endpoints:** `GET /admin/users?query=` (find a user to deactivate) and `GET /services/:id/slots?view=manage` (the owner's calendar with bookings).
- **Known limits:** a Service archived by an Admin can be published again by its Guide (nothing marks why it was archived); a deactivated user's access token keeps working until it expires (≤ 15 min), as specified.

## Further Notes

- **Decisions made while writing this spec** (not discussed in detail, easy to change): the 2-hour minimum lead time for reservations; contacts stay visible for 14 days after the meeting; the Tourist can see guide reviews about themselves; a Service's city is fixed once it leaves draft; admins choose whether a no-show is refunded.
- Prices are per Booking only (decision 2026-12-05, replacing the earlier per-person rule): `total_amount = unit_price_amount`, whatever `guests_count` is. `services` has no pricing-mode column; adding per-person pricing back is one enum column and a change to the total formula and its CHECK constraint.
