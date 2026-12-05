# 04: Saved cards and the charge and refund core

**Owner:** Dev B

**What to build:** Any User can save cards (tokenized by the demo provider), list them, pick the default and remove one. The payments module also provides the internal `chargeOnce`, `refundPayment` and `assertUsableCard` operations with the signatures in spec 0003, "Contracts between the tracks". Subscriptions (Dev A, ticket 09) and bookings (ticket 13) build on them. Rules: spec 0002 "Payments" and ADR 0005.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `POST /api/payments/methods` with a test card number, expiry and CVC stores only the token, brand, last 4 and expiry; the response never contains the number; the first card becomes the default
- [ ] `GET /api/payments/methods` lists the caller's cards that aren't detached; `PUT …/:id/default` switches the default (one default per user)
- [ ] `DELETE …/:id` sets `detached_at`; refused with 409 if a live subscription or a `pending`/`payment_failed` Booking uses it; another user's card returns 404
- [ ] `chargeOnce` writes a `pending` payment, calls the provider outside a transaction, then marks it `succeeded` or `failed` with `failure_code`; a failed row is never turned into a successful one; the same idempotency key never charges twice
- [ ] `refundPayment` creates a `refunds` row with key `refund:<paymentId>`, marks the payment `refunded`, and is safe to call twice
- [ ] `assertUsableCard` returns 404 for someone else's card and 409 for a detached or expired one
- [ ] Provider events are written to `payment_events`, unique by `provider_event_id`
- [ ] Tests cover saving each test card, the default switch, delete refusals, a failed charge followed by a successful one (two rows), idempotent charge and idempotent refund
