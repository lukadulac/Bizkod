# 11: Subscription renewal job, upload cleanup job, admin service deactivation

**Owner:** Dev A

**What to build:** The renewal job charges due subscriptions, retries failed ones daily, archives the Service after the grace period, and closes paused subscriptions at period end. The cleanup job deletes stale pending uploads. An Admin can deactivate a Service. This ticket also provides `archiveAllForGuide` for user deactivation (ticket 19). Rules: spec 0002, "Subscriptions" (renewal), "Jobs" and "Reports and admin".

**Blocked by:** 09, 05

**Status:** ready-for-agent

- [ ] Due `active` subscription: success advances the period; failure sets `past_due` with `next_charge_at = now + 24 h`, and the Service stays visible
- [ ] Due `past_due`: success returns to `active` without free days; failure at or after period end + 3 days sets `expired` and archives the Service; otherwise retry in 24 h
- [ ] `active` with `cancel_at_period_end` and the period over: `canceled`, Service archived
- [ ] The cleanup job deletes `pending` files older than 24 h from storage and the database
- [ ] Running the jobs twice in a row changes nothing the second time
- [ ] `POST /api/admin/services/:id/deactivate` archives the Service and cancels its live subscription; existing paid Bookings are untouched
- [ ] `archiveAllForGuide(tx, guideId)` archives all of a Guide's Services and cancels their live subscriptions without renewal
- [ ] Tests go through `POST /api/admin/jobs/run` with the fake clock: renewal success, failure → past_due and still in search, 3 days later → expired and archived, pause → archived at period end, stale file removed
