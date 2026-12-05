# 13: Accept, decline, retry payment, contact reveal

**Owner:** Dev B

**What to build:** The Guide accepts a pending request, which charges the Tourist's card at once, or declines it. On a failed charge the Tourist can retry within the pay window, with the same or another card. Once paid, each participant sees the other's contact details on the Booking. Rules: spec 0002, "Bookings" (accept, decline, retry, contact reveal).

**Blocked by:** 12, 04

**Status:** ready-for-agent

- [ ] `POST /api/bookings/:id/accept` (the Booking's Guide) from `pending` before `respond_by`: sets `accepted_at`, charges via `chargeOnce` with key `booking:<id>:attempt:<n>`
- [ ] Success: `paid`, `paid_at`. Failure: `payment_failed`, `pay_by = min(now + 12 h, slot start)`, failure code in the response
- [ ] After `respond_by`: 409 `DEADLINE_PASSED`; wrong status: 409 `INVALID_STATE`; another Guide: 404
- [ ] `POST /api/bookings/:id/decline` from `pending` sets `declined`, and the Slot is free again
- [ ] `POST /api/bookings/:id/pay` (Tourist) from `payment_failed` before `pay_by`, optionally with another card (which becomes the Booking's card): success → `paid`; failure → stays `payment_failed` with the same deadline
- [ ] `contact` block on `GET /api/bookings/:id` only when `paid`, or `completed` within 14 days after the Slot ends: the Tourist sees the Guide's phone, WhatsApp/Viber flags and contact hours; the Guide sees the Tourist's phone. No other endpoint returns these fields
- [ ] Tests cover: success card → paid and contact shown to both; `insufficient_funds` → payment_failed, retry with another card → paid (two payment rows); decline frees the Slot; contact absent before payment and for third parties; late accept refused
