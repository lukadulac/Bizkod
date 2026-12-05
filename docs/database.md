# Database

Every table, what it is for, and how it links to the others. Business rules (who may do what, and when) are in [spec 0002](specs/0002-marketplace.md); the user's view is in [user-flows.md](user-flows.md).

- Schema: [`database/prisma/schema.prisma`](../database/prisma/schema.prisma)
- Migrations: [`database/prisma/migrations/`](../database/prisma/migrations/) (`20261205115537_init_auth`, `20261205151654_marketplace`)
- Seed: [`backend/src/scripts/seed.ts`](../backend/src/scripts/seed.ts) and [`seed-data.ts`](../backend/src/scripts/seed-data.ts)

## Conventions

| Rule | Why |
|---|---|
| Tables plural `snake_case`; Prisma models `PascalCase`, fields `camelCase` with `@map` | Same as the auth tables (spec 0001) |
| Every id is a `uuid`; every timestamp is `timestamptz(3)` | Ids can't be guessed or counted; times are stored in UTC |
| Money = `integer` cents + `currency` (`char(3)`, EUR for now) | No float rounding errors; how Stripe and Adyen store money |
| Prices, commission and plan price are **copied** onto bookings and subscriptions | Changing a price later never changes the past |
| Ratings are stored as `rating_sum` + `rating_count` | The average is exact (`sum / count`) and cheap to update |
| **Nothing that others depend on is deleted.** Foreign keys use `ON DELETE RESTRICT` | Reviews, bookings and payments must keep their references. Services are archived, users deactivated, slots and cards marked removed |
| Rules Prisma can't express are hand-written at the end of the migration | CHECKs, partial unique indexes and an exclusion constraint; listed [below](#database-enforced-rules) |

## Diagram

```mermaid
erDiagram
    users ||--o| profiles : has
    users ||--o{ files : uploads
    users ||--o{ services : "publishes (guide)"
    users ||--o{ payment_methods : saves
    users ||--o{ bookings : "reserves (tourist)"
    users ||--o{ bookings : "receives (guide)"
    users ||--o{ reviews : writes
    users ||--o{ reviews : "is reviewed"
    users ||--o{ favorites : saves
    users ||--o{ reports : files

    countries ||--o{ cities : contains
    countries ||--o{ profiles : "home country"
    cities ||--o{ services : hosts
    cities |o--o{ cities : "merged into"

    services ||--o{ service_categories : tagged
    categories ||--o{ service_categories : tags
    services ||--o{ service_photos : shows
    files ||--o| service_photos : is
    services ||--o{ service_slots : offers
    services ||--o{ service_subscriptions : "paid by"
    subscription_plans ||--o{ service_subscriptions : prices
    services ||--o{ favorites : "saved in"

    service_slots ||--o{ bookings : "booked by"
    payment_methods ||--o{ bookings : "charged for"
    bookings ||--o{ payments : "paid by"
    service_subscriptions ||--o{ payments : "paid by"
    payment_methods ||--o{ payments : used
    payments ||--o{ refunds : "refunded by"
    payments ||--o{ payment_events : logs

    bookings ||--o{ reviews : "reviewed in"
    reviews ||--o{ review_photos : shows
    files ||--o| review_photos : is
    files ||--o| profiles : avatar
```

## Tables

### Accounts (spec 0001)

**`users`**: one row per account. `role` is `admin | tourist | guide`. New: `deactivated_at`. A deactivated user can't log in and their Services are archived; the row stays, because bookings, payments and reviews point to it.

**`refresh_tokens`, `password_reset_tokens`**: sessions and password resets (ADR 0002). The only tables whose rows are deleted (`ON DELETE CASCADE` from `users`).

### Places and categories

**`countries`**: fixed ISO 3166-1 list (249 rows), seeded. `code` (`ES`) is unique. `default_timezone` is the IANA zone given to new cities in that country, where one zone covers the country.

**`cities`**: where Services happen.
- `country_id → countries`. `slug` is the lowercase ASCII name; `unique(country_id, slug)` blocks "Barcelona" and "barcelona".
- `latitude`, `longitude` center the map. `timezone` (IANA) shows slot times in local time; required once approved.
- `status`: `pending` (proposed by a guide, `proposed_by_id → users`), `approved`, `rejected`, or `merged` (a duplicate; `merged_into_id → cities`). `reviewed_by_id → users` and `reviewed_at` record the admin decision.
- Seeded as approved: Barcelona, Madrid, Valencia, Seville, Málaga, Granada, Bilbao, Palma, Belgrade, Novi Sad.

**`categories`**: `kind = theme` (food & drink, nightlife, culture & history, adrenaline & outdoors, nature, art & crafts, home visit, sports, photo walk, hidden gems) or `kind = audience` (solo-friendly, family-friendly, wheelchair accessible, pet-friendly). `slug` unique, `icon` (Lucide name) and `color` (`#RRGGBB`) for the app's chips and map markers, `sort_order`, `is_active`.

### Profiles and files

**`profiles`**: one per user (`user_id` is both primary key and foreign key).
- Public: `bio`, `avatar_file_id → files`, `home_country_id → countries`, `languages` (ISO 639-1 array), `rating_sum`, `rating_count`.
- **Private** (contact, revealed only in a paid booking): `phone` (E.164; every Tourist has one from sign-up, a Guide needs one to publish), `has_whatsapp`, `has_viber`, `contact_hours` (Guides).

**`files`**: metadata of every uploaded image; the bytes are in storage (ADR 0006).
- `owner_id → users`, `purpose` (`avatar | service_photo | review_photo`), `storage_key` (unique), `mime_type`, `size_bytes`, `width`, `height`, `checksum_sha256`.
- `status`: `pending` after upload, `ready` once attached (`attached_at`). Pending files older than 24 h are cleaned up.
- A file is used in at most one place: `service_photos.file_id`, `review_photos.file_id` and `profiles.avatar_file_id` are each unique.

### Services

**`services`**: what a guide offers in a city (the "post").
- `guide_id → users`, `city_id → cities`.
- `title`, `description`, `price_amount` (cents **per Booking**, the same for any number of guests), `currency`, `duration_minutes`, `max_guests`.
- `meeting_point` (text) and `latitude`, `longitude`: the pin on the map.
- `status`: `draft | active | paused | archived`, with `published_at`, `paused_at`, `archived_at`.
- `rating_sum`, `rating_count`: published tourist reviews of this service.

**`service_categories`**: many-to-many between services and categories. Primary key `(service_id, category_id)`.

**`service_photos`**: up to 10 photos per service. `(service_id, file_id)`, `sort_order`.

**`service_slots`**: bookable time windows.
- `service_id → services`, `starts_at`, `ends_at`.
- `guide_id` is a copy of the service's guide, so the database can forbid **overlapping slots of one guide across all their services**.
- `removed_at`: the guide removed the slot. Kept, not deleted, because bookings may point to it.

**`favorites`**: a tourist's saved services. Primary key `(user_id, service_id)`. With `favorite_categories`, the only marketplace tables with `ON DELETE CASCADE` (they hold no history).

**`favorite_categories`**: categories a user likes, picked in Profile or saved by the AI assistant when the user says what they enjoy. Primary key `(user_id, category_id)`; `created_at` keeps the user's order (most important first). The map and search list them first and the assistant ranks them first.

### Subscriptions

**`subscription_plans`**: price list. One row now: `monthly`, 999 cents (€9.99), 1 month.

**`service_subscriptions`**: the monthly fee that keeps one service visible.
- `service_id → services`, `plan_id → subscription_plans`, `payment_method_id → payment_methods` (card used for renewals).
- `price_amount`, `currency`: copied from the plan at start.
- `status`: `active | past_due | canceled | expired`. `current_period_start`, `current_period_end`, `cancel_at_period_end` (set when the guide pauses), `next_charge_at` (when the job charges next), `canceled_at`, `ended_at`.
- A service has **at most one live subscription** (`active` or `past_due`). Reactivating a lapsed service creates a new row, so the history of periods is kept.

### Bookings

**`bookings`**: a tourist's reservation of one slot.
- `service_id → services`, `slot_id → service_slots`, `tourist_id → users`, `guide_id → users` (copy of the service's guide), `payment_method_id → payment_methods` (card charged on acceptance).
- Price copied at reservation: `unit_price_amount` (the Service price), `guests_count`, `total_amount` (= unit; guests don't change the price), `commission_bps` (1000 = 10%), `platform_fee_amount`, `currency`. The guide earns `total_amount − platform_fee_amount`.
- `tourist_phone` (E.164): given at reservation, shown to the guide after payment.
- `status`: `pending | payment_failed | paid | declined | expired | canceled | completed | no_show`.
- Deadlines: `respond_by` (guide must answer), `pay_by` (tourist must pay after a failed charge).
- Timestamps per step: `accepted_at`, `paid_at`, `declined_at`, `expired_at`, `canceled_at` + `canceled_by` (`tourist | guide | admin | system`) + `cancel_reason`, `completed_at`, `no_show_at`.
- **One live booking per slot**: only one booking in `pending`, `payment_failed`, `paid`, `completed` or `no_show` can point to a slot. Declined, expired and canceled bookings free it.

### Payments (ADR 0005)

**`payment_methods`**: saved cards. `user_id → users`, `provider`, `provider_payment_method_id` (token, unique), `brand`, `last4`, `exp_month`, `exp_year`, `is_default`, `detached_at` (removed by the user; kept because payments point to it). At most one default card per user.

**`payments`**: one row per charge attempt.
- `payer_id → users`, `purpose` (`booking | subscription`), then **exactly one** of `booking_id → bookings` or `subscription_id → service_subscriptions`, matching the purpose.
- `payment_method_id → payment_methods`, `amount`, `currency`.
- `status`: `pending | succeeded | failed | partially_refunded | refunded`. `failure_code` (e.g. `insufficient_funds`) and `failure_message` on failure.
- `provider`, `provider_payment_id` (unique), `idempotency_key` (unique: a retried request never charges twice).
- `period_start`, `period_end`: for subscription payments, the period paid for (required).
- At most **one successful payment per booking**, and **per subscription period**.

**`refunds`**: money returned on a payment. `payment_id → payments`, `amount`, `currency`, `status`, `reason`, `initiated_by` (actor), `provider_refund_id`, `idempotency_key`.

**`payment_events`**: log of provider events (webhooks). `provider_event_id` is unique, so an event delivered twice is processed once. `payment_id → payments`, `type`, `payload` (JSON), `processed_at`.

### Reviews

**`reviews`**: one side's rating of the other after a completed booking.
- `booking_id → bookings`, `service_id → services` (copy, for the service page), `author_id → users`, `subject_id → users`.
- `direction`: `tourist_to_guide` (public) or `guide_to_tourist` (visible to guides only).
- `rating` 1–5, `comment`.
- `published_at`: null while the review is blind; set when both sides have reviewed or the 14-day window closes.
- `unique(booking_id, direction)`: one review per side per booking.

**`review_photos`**: up to 5 photos on a tourist's review. `(review_id, file_id)`, `sort_order`.

### Moderation

**`reports`**: complaints to the admin.
- `reporter_id → users`, `reason` (`no_show | inappropriate_content | safety | fraud | other`), `details`.
- **Exactly one** target: `target_user_id`, `target_service_id`, `target_review_id` or `target_booking_id`.
- `status` (`open | resolved | dismissed`), `resolved_by_id → users`, `resolved_at`, `admin_note`.

## How the main flows touch the tables

| Step | Rows written |
|---|---|
| Guide proposes a city | `cities` (`pending`, `proposed_by_id`) |
| Admin approves / merges | `cities.status`, `reviewed_*`; on merge, `services.city_id` moves to the target city |
| Guide creates a service | `services` (`draft`), `service_categories`, `service_photos` + `files.status = ready` |
| Guide adds slots | `service_slots` |
| Guide publishes | `payments` (subscription, `succeeded`) → `service_subscriptions` (`active`) → `services.status = active` |
| Renewal fails, then lapses | `payments` (`failed`) → `service_subscriptions.status = past_due` → … → `expired` → `services.status = archived` |
| Tourist reserves | `bookings` (`pending`, price copied, `respond_by`) |
| Guide accepts | `payments` (booking) → `bookings.status = paid` or `payment_failed` + `pay_by` |
| Cancellation after payment | `bookings.status = canceled`, `refunds` (if due), `payments.status = refunded` |
| Slot ends | `bookings.status = completed` |
| Review | `reviews` (+ `review_photos`); on publish, `profiles.rating_*` and (tourist reviews) `services.rating_*` |
| Report | `reports` (a no-show also sets `bookings.status = no_show`) |

## Database-enforced rules

The application checks these too (to return clear errors), but the database is the last line of defense, so a bug or a race can't break them.

| Table | Rule | Constraint |
|---|---|---|
| `service_slots` | A guide can't have two overlapping live slots, across all their services | `service_slots_no_overlap` (exclusion, `btree_gist`) |
| `service_slots` | `ends_at > starts_at` | `service_slots_time_check` |
| `bookings` | One live booking per slot (two tourists can't grab the same slot at once) | `bookings_one_live_per_slot` (partial unique) |
| `bookings` | `total_amount = unit_price_amount` (migration `flat_booking_price`); fee between 0 and total; commission 0–100% | `bookings_total_check`, `bookings_fee_check`, `bookings_commission_check` |
| `bookings` | Paid, completed and no-show bookings have `paid_at`; `payment_failed` has `pay_by`; canceled has `canceled_at` and `canceled_by` | `bookings_paid_at_check`, `bookings_pay_by_check`, `bookings_canceled_check` |
| `bookings` | Tourist ≠ guide; tourist phone in E.164 | `bookings_tourist_not_guide_check`, `bookings_tourist_phone_e164_check` |
| `payments` | Target matches purpose; subscription payments have a period | `payments_target_check` |
| `payments` | At most one successful payment per booking and per subscription period | `payments_one_success_per_booking`, `payments_one_success_per_subscription_period` |
| `service_subscriptions` | At most one live subscription per service | `service_subscriptions_one_live_per_service` |
| `payment_methods` | At most one default card per user; valid last 4 and expiry | `payment_methods_one_default_per_user`, `payment_methods_last4_check`, `payment_methods_exp_check` |
| `services` | Price > 0; 15 min–24 h; 1–50 guests; valid coordinates; active implies published | `services_*_check` |
| `cities` | Approved implies a time zone; merged implies a target (not itself); valid coordinates | `cities_*_check` |
| `reviews` | Rating 1–5; author ≠ subject | `reviews_rating_check`, `reviews_author_not_subject_check` |
| `reports` | Exactly one target | `reports_one_target_check` |
| `categories` | `color` is `#RRGGBB` uppercase hex (or null) | `categories_color_check` |
| `files` | `ready` exactly when `attached_at` is set; size and dimensions > 0 | `files_ready_attached_check`, `files_size_check` |
| `profiles`, `services` | `rating_sum` between `rating_count` and `5 × rating_count` | `*_rating_check` |
| all money columns | Positive amounts; 3-letter uppercase currency | `*_amount_check`, `*_price_check`, `*_currency_check` |
| all history tables | Can't be deleted while referenced | `ON DELETE RESTRICT` foreign keys |

## Working with the schema

```bash
cd database && docker compose up -d      # Postgres on localhost:5433
cd ../backend
npm run db:migrate                        # apply migrations (dev)
npm run db:generate                       # regenerate the Prisma client
npm run db:seed                           # admin, reference data, demo users and a demo service
npm run db:studio                         # browse the data
```

Seed data (idempotent, safe to re-run):
- **Always:** admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, 249 countries, 10 approved cities, 15 categories, the monthly plan.
- **Outside production:** `turista@demo.local` and `domacin@demo.local` (password `Demo12345!`) with profiles and saved demo cards, and an active service "Tapas night with a local in Gràcia" (Barcelona, €35 per booking) with a paid subscription and one slot a day for the next 7 days.
- **Demo photos (outside production):** every demo user gets a profile photo and every demo service two or three photos, as `ready` `files` under `avatar/demo/` and `service_photo/demo/`. The originals and their licenses are in `backend/seed-images/`. A user or Host who changes their photos keeps them on the next run.

To add a hand-written constraint: `npx prisma migrate dev --create-only --name <name>`, append the SQL at the end of the new `migration.sql`, apply it with `npm run db:migrate`, and add a row to the table above.
