# 15: Booking expiry and completion jobs, no-show

**Owner:** Dev B

**What to build:** Unanswered requests and unpaid failed payments expire on their own; paid Bookings become completed when their Slot ends. Within 48 hours after the end, either participant can report a no-show, which blocks reviews and creates a report for the Admin. Rules: spec 0002, "Bookings" (completion, no-show) and "Jobs".

**Blocked by:** 13

**Status:** ready-for-agent

- [ ] `expireBookings`: `pending` past `respond_by` and `payment_failed` past `pay_by` → `expired`, `expired_at` set; the Slot is free again
- [ ] `completeBookings`: `paid` with the Slot ended → `completed`, `completed_at` set
- [ ] Both jobs use conditional updates, so running them twice, or alongside an accept, is safe
- [ ] `POST /api/bookings/:id/no-show` (either participant) from `completed` within `NO_SHOW_REPORT_HOURS` after the end: `no_show`, `no_show_at`, and a `reports` row with reason `no_show` targeting the Booking; later → 409 `DEADLINE_PASSED`
- [ ] Tests run the jobs through `POST /api/admin/jobs/run` with the fake clock: request expires after 24 h, failed payment expires after 12 h, paid → completed after the Slot ends, no-show inside and outside the window
