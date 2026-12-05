# 18: Reports and admin report handling

**Owner:** Dev B

**What to build:** Any User reports a user, Service, review or Booking. The Admin lists open reports and resolves or dismisses them with a note. For no-show reports, dismissing returns the Booking to completed and reopens reviews; resolving keeps it a no-show and can refund the Tourist. Rules: spec 0002, "Bookings" (no-show) and "Reports and admin".

**Blocked by:** 15, 14

**Status:** ready-for-agent

- [ ] `POST /api/reports` (rate-limited) with `reason`, optional `details` (≤ 2000) and exactly one target; a target the reporter can't see returns 404
- [ ] `GET /api/admin/reports?status=open` lists reports with their target
- [ ] `POST /api/admin/reports/:id/resolve` and `…/dismiss` with `adminNote` set the status, `resolved_by_id` and `resolved_at`; handling a closed report → 409
- [ ] No-show dismissed: Booking back to `completed` (the review window is unchanged); no-show resolved with `refund: true`: the Tourist is refunded through the internal cancel/refund path
- [ ] Tests cover creating each target type, the one-target rule, admin-only access, and both no-show outcomes
