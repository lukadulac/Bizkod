# 09: Publish, pause, resume and manage the subscription

**Owner:** Dev A

**What to build:** A Guide publishes a draft or archived Service by paying the first month with a saved card; on success the Service becomes active and visible. They can pause (hidden, no renewal), resume within the paid period, pay a past-due subscription by hand, and change the renewal card. Charges go through `chargeOnce` from ticket 04. Rules: spec 0002, "Services" (statuses) and "Subscriptions".

**Blocked by:** 07, 04

**Status:** ready-for-agent

- [ ] `POST /api/services/:id/publish` with `paymentMethodId` checks: status `draft` or `archived`, city approved (409 `CITY_NOT_APPROVED`), at least one photo and complete Guide contact (409 `PROFILE_INCOMPLETE`), Guide not deactivated, no live subscription
- [ ] Success: in one transaction, an `active` subscription (plan price copied, period of one month, `next_charge_at`), the payment linked, the Service `active` and `published_at` set the first time
- [ ] Failure: 402 `PAYMENT_FAILED` with `details.failureCode`; the Service stays as it was and the failed payment row is kept
- [ ] `POST /api/services/:id/pause` from `active` sets `paused` and `cancel_at_period_end`; `POST …/resume` from `paused` within the paid period reverts both, and after the period returns 409
- [ ] `POST /api/subscriptions/:id/pay` for a `past_due` subscription retries the same period with any of the Guide's cards; `PUT /api/subscriptions/:id/payment-method` changes the card
- [ ] Reactivating an archived Service creates a new subscription row; the old row stays
- [ ] The owner's Service view includes the subscription status and period end
- [ ] Tests cover each refusal reason, success card → active and visible to others, `insufficient_funds` card → 402 and still draft, pause/resume, reactivation creating a second row
