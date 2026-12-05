# 19: Admin deactivates a User

**Owner:** Dev B

**What to build:** An Admin deactivates a User: they're logged out (refresh tokens deleted, access token expires within 15 minutes), their Services are archived and subscriptions canceled (via `archiveAllForGuide` from ticket 11), and their future live Bookings are canceled by the Admin with full refunds for paid ones. Login and refresh are already refused (ticket 02). Rules: spec 0002, "Reports and admin".

**Blocked by:** 14, 11

**Status:** ready-for-agent

- [ ] `POST /api/admin/users/:id/deactivate` sets `deactivated_at` and deletes the user's refresh tokens; deactivating an Admin or an already deactivated user → 409
- [ ] For a Guide: all Services archived, live subscriptions canceled
- [ ] Future `pending`, `payment_failed` and `paid` Bookings where the user is the Tourist or the Guide are canceled with `canceled_by = admin`; paid ones are fully refunded
- [ ] The user disappears from search, the guide list and public profiles; past Bookings, payments and reviews stay
- [ ] Tests cover deactivating a Guide with an active Service and a paid future Booking (refund created, Service archived), and a Tourist with a pending Booking; the user can't log in afterwards
