# 14: Cancellation, refunds and guide earnings

**Owner:** Dev B

**What to build:** Either participant cancels a Booking according to the refund table: free before payment, a full refund for a Tourist cancelling at least 48 hours ahead, no refund later, and always a full refund when the Guide cancels. Guides see their earnings after commission and refunds. Rules: spec 0002, "Bookings" (cancel, earnings).

**Blocked by:** 13

**Status:** ready-for-agent

- [ ] `POST /api/bookings/:id/cancel` with optional `reason`, for either participant: `pending`/`payment_failed` → `canceled` without any payment action
- [ ] `paid` and Tourist ≥ `FREE_CANCELLATION_HOURS` before start → `canceled`, refund via `refundPayment`, payment `refunded`; < 48 h → `canceled`, no refund
- [ ] `paid` and Guide at any time → `canceled` with a full refund, `canceled_by = guide`
- [ ] `canceled_at`, `canceled_by` and `cancel_reason` set; the Slot is free again; other statuses → 409 `INVALID_STATE`
- [ ] An internal cancel operation for the Admin (refund or not, `canceled_by = admin`) exists for tickets 18 and 19
- [ ] `GET /api/guides/me/earnings` lists each Booking with a successful, non-refunded payment as `total − platform fee`, refunded ones as 0, and the total
- [ ] Tests cover the three refund cases (with the fake clock at 49 h and 47 h before start), Guide cancellation, and earnings after one refunded and one paid Booking
