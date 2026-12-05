# User flows

How the product works from each user's side: what a Tourist, a Guide and an Admin do, in what order, and what the system does in response.
This is the reference for designing the UI. The exact business rules are in [spec 0002](specs/0002-marketplace.md), and the tables in [database.md](database.md).

**Status:** agreed 2026-12-05.

## The idea in one paragraph

Guides (locals) publish **services** in a **city**: a dinner at home, a night out, a cooking class, a walk through the hidden parts of town. Each service costs the guide **€9.99 a month** to stay visible. Tourists find services on a **map**, reserve a **time slot**, and once the guide accepts, the tourist's card is charged automatically. Payment unlocks the guide's **phone number and WhatsApp/Viber** (and the guide gets the tourist's), so they arrange the details directly. There is no chat in the app. After the meeting, both sides leave a **review** of each other. The platform earns the subscription plus a **10% commission** on every booking.

## Roles

| Role | Who | Registers through the app |
|---|---|---|
| **Tourist** | A traveler looking for a local experience | Yes |
| **Guide** | A local who offers services (called "Host" in the UI) | Yes |
| **Admin** | Platform operator | No, created by the seed script only |

One account has one role (ADR 0003). An account is never deleted, only deactivated.

---

## 1. Guide: set up a profile

1. The guide registers and logs in (already built, spec 0001).
2. The guide fills in a profile:
   - profile photo, bio, languages they speak;
   - **contact details**: phone number (international format, e.g. +34 …), whether they use WhatsApp and/or Viber, and when they are reachable (free text, e.g. "9–21 every day").
3. Contact details are **never shown publicly**. They are revealed only to a tourist who has paid for a booking with this guide.

## 2. Guide: create a service

1. **Pick a city.** The guide searches the list of cities.
   - If the city is missing, the guide proposes it: picks the country (fixed list), types the name and taps the map to set its location.
   - A proposed city waits for **admin approval**. Until then, services in it can be saved as drafts but not published.
2. **Describe the service:**
   - title and description;
   - **categories**: one or more themes (food & drink, nightlife, culture & history, adrenaline & outdoors, nature, art & crafts, home visit, sports, photo walk, hidden gems) and optional audience tags (solo-friendly, family-friendly, wheelchair accessible, pet-friendly);
   - **price per booking** in EUR (the same for any number of guests), duration, maximum number of guests;
   - **meeting point** set on the map (this is where the service appears on the map);
   - up to **10 photos**.
3. The service is saved as a **draft**. It is not visible to tourists yet.

## 3. Guide: add available time slots

1. The guide picks a date and **one or more start times** on it, e.g. "Sat 14 Dec, 10:00 and 18:00"; each slot lasts the service's duration.
2. Shortcut: **repeat weekly for N weeks** repeats every chosen time.
3. Rules the app enforces:
   - a slot can't be in the past, and must end after it starts;
   - a guide can't have two overlapping slots, even in different services (one person, one place at a time);
   - one slot takes **one booking**: the tourist's group gets the guide to themselves;
   - a slot with an active booking can't be moved or deleted; the guide has to cancel the booking first (refund rules apply).

## 4. Guide: publish the service (subscription)

1. The guide saves a card (see [Cards](#cards)).
2. The guide taps **Publish** and pays the first month (**€9.99**). There is no free trial.
3. The service becomes **active** and appears on the map and in search.
4. **Renewal is automatic** every month from the saved card.
   - If a renewal charge fails, the subscription is **past due**. The service stays visible, the app retries once a day, and the guide can pay by hand with another card.
   - If it is still unpaid **3 days** after the period ended, the subscription **expires** and the service is **archived**.
5. **Archived** means hidden and closed to new bookings. Nothing is deleted: reviews, photos and booking history stay. Bookings that were already paid still happen. The guide can reactivate the service at any time by paying again.
6. **Pause:** the guide can hide a service themselves. Auto-renewal stops at the end of the paid month, and there is no refund for the rest of the month. Resuming within the paid month makes it active again; after that, the guide pays again as when publishing.

## 5. Tourist: discover

Two separate searches:

**Services (map)**
- A map of active services in a city; each pin is one service at its meeting point.
- Filters: city, category, date (has a free slot that day), number of guests, price.
- A service card shows the service (photo, title, price, duration) **and the guide up front**: photo, name, rating, languages.

**Guides (list)**
- A list of guides who have at least one active service in the chosen city.
- Filters: city, language, category. Sorted by rating.
- Each row: photo, name, languages, rating, number of services. Tapping opens the guide's profile with their services and reviews.

**Service detail page:** photos, description, categories, price, meeting point, free slots, the guide block, and reviews from tourists (with photos).

**Favorites:** a tourist can save a service and find it later.

## 6. Tourist: reserve a slot

1. The tourist picks a **date**, then one of that day's free times (starting at least 2 hours from now), and the number of guests (up to the maximum).
2. The tourist enters their **phone number** (stored on this booking only) and picks a saved card.
3. The app shows the total: the **price per booking**; the number of guests doesn't change it.
4. The tourist taps **Reserve**. Nothing is charged yet.
5. The booking is **pending** and the slot is held for this tourist.

## 7. Guide: accept or decline

1. The guide sees the request: date, number of guests, and the **tourist's rating and the reviews other guides wrote about them** (only guides can see these).
2. The guide has **24 hours** (and at most until the slot starts) to answer.
   - **Decline:** the booking is declined and the slot is free again.
   - **No answer in time:** the booking expires and the slot is free again.
   - **Accept:** the tourist's card is charged automatically (step 8).

## 8. Payment and contact reveal

1. On acceptance, the platform charges the tourist's card for the total.
2. **Success:** the booking is **paid**.
   - The tourist sees the guide's phone number, WhatsApp/Viber and contact hours.
   - The guide sees the tourist's phone number.
   - They arrange the details directly on WhatsApp or Viber.
   - The contacts stay visible until 14 days after the meeting.
3. **Failure** (e.g. insufficient funds): the booking is **payment failed**. The tourist has **12 hours** (and at most until the slot starts) to retry with the same or another card. If they don't, the booking expires and the slot is free again.
4. Every charge attempt is recorded, including failed ones.
5. Money split: the tourist pays the full price; the platform keeps **10%**; the guide earns 90%.

## 9. Cancellation and refunds

| Who cancels | When | Result |
|---|---|---|
| Either side | Before payment | Free; slot released |
| Tourist | At least **48 h** before the start | Full refund |
| Tourist | Less than 48 h before the start | No refund |
| Guide | Any time | Full refund to the tourist; recorded against the guide |

## 10. After the meeting

1. When the slot's end time passes, a paid booking becomes **completed** automatically.
2. Within **48 hours**, either side can report that it **didn't happen**. The booking is marked **no-show**, reviews are blocked, and the report goes to the admin.

## 11. Reviews (both directions)

1. After a completed booking, the **tourist reviews the guide** and the **guide reviews the tourist**: a rating of 1–5 and a comment. A tourist can add up to **5 photos**.
2. Reviews are open for **14 days** after the meeting, one per side per booking.
3. **Blind:** neither side sees the other's review until both have written one, or until the 14 days are over. This prevents revenge reviews.
4. No editing after submitting, and no public replies.
5. Who sees what:
   - Tourist → guide reviews: **public**, on the guide's profile and the service page.
   - Guide → tourist reviews: **guides only**, shown when a tourist's reservation arrives.

## 12. Guide: earnings

The guide sees their earnings: paid bookings minus the 10% commission minus refunds, per booking and in total. There are no real payouts in the demo.

## 13. Admin

The admin works in a **web console** (browser, sidebar with Overview, Cities, Reports, Users). Tourists and guides use the **phone app**. An admin who logs in on a phone, or a tourist or guide who logs in on the web, sees a screen that points them to the right app (ADR 0008).

- **Cities:** approve a proposed city, merge it into an existing one (draft services move with it), or reject it.
- **Reports:** handle reports about no-shows, services, reviews or users; resolve or dismiss them with a note.
- **Deactivate** a user or a service.

## Cards

- A user saves a card once and can save several; one is the default.
- The app stores only what the payment provider returns: a token, the card brand, the last 4 digits and the expiry. **Never the card number.**
- Payments are a **demo provider** that behaves like Stripe, with test cards: one always succeeds, one fails with "insufficient funds", one fails with "card declined". This lets us show a failed payment and a retry live.

## Photos

| Where | Max |
|---|---|
| Profile photo | 1 (replacing it deletes the old one) |
| Service | 10 |
| Review | 5 |

Accepted: JPEG, PNG, WebP, HEIC. Photos are resized and **location data is removed** before they are stored, so a photo of a home doesn't reveal its address.

---

## States

### Booking

```mermaid
stateDiagram-v2
    [*] --> pending: tourist reserves
    pending --> declined: guide declines
    pending --> expired: guide doesn't answer in 24 h
    pending --> canceled: either side cancels
    pending --> paid: guide accepts, charge succeeds
    pending --> payment_failed: guide accepts, charge fails
    payment_failed --> paid: tourist retries, charge succeeds
    payment_failed --> expired: not paid in 12 h
    payment_failed --> canceled: either side cancels
    paid --> canceled: cancellation (refund rules)
    paid --> completed: slot end time passes
    completed --> no_show: reported within 48 h
```

### Service

```mermaid
stateDiagram-v2
    [*] --> draft: guide creates
    draft --> active: city approved, first month paid
    active --> paused: guide pauses
    paused --> active: guide resumes
    active --> archived: subscription expired / admin
    paused --> archived: paid period over
    archived --> active: guide pays again
```

### Subscription

```mermaid
stateDiagram-v2
    [*] --> active: first payment
    active --> active: monthly renewal succeeds
    active --> past_due: renewal fails
    past_due --> active: retry or manual payment succeeds
    past_due --> expired: 3 days without payment
    active --> canceled: guide pauses, period ends
```

## Time limits

| Rule | Value |
|---|---|
| Subscription price | €9.99 / month / service |
| Commission | 10% of each booking |
| Guide must answer a reservation | 24 h (and before the slot starts) |
| Tourist must pay after a failed charge | 12 h (and before the slot starts) |
| Free cancellation for the tourist | Up to 48 h before the start |
| Grace period for an unpaid subscription | 3 days |
| Report a no-show | Within 48 h after the end |
| Write a review | Within 14 days after the end |
| Unused uploaded photos are cleaned up | After 24 h |

All values live in config, so they can be changed without code changes.

## Screens

| Tourist | Guide | Admin |
|---|---|---|
| Map of services (with filters) | Profile and contact details | Cities waiting for approval |
| Guide list | My services (draft / active / paused / archived) | Reports |
| Service detail | Create / edit service | Users and services (deactivate) |
| Guide profile | Time slots (add, repeat weekly) | |
| Reserve (slot, guests, phone, card) | Publish / subscription and renewal status | |
| My bookings (status, contact after payment, cancel) | Booking requests (tourist rating, accept / decline) | |
| Write a review | My bookings (contact after payment, cancel) | |
| Favorites | Write a review | |
| Cards | Earnings | |
| Profile | Cards | |

## Not in this version

- Chat in the app (contact happens on WhatsApp/Viber).
- Real payments and payouts to guides (demo provider only).
- Guide identity verification ("verified" badge).
- Notifications (push or email) about bookings and reviews.
- Weekly recurring schedules; group slots shared by several bookings.
- Editing reviews and public replies to reviews.
- Currencies other than EUR.
