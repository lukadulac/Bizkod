# 16: Two-way blind reviews

**Owner:** Dev B

**What to build:** After a completed Booking, each side reviews the other once within 14 days. Reviews stay hidden until both sides have written one or the window closes; on publishing, ratings are added to the subject's profile and, for Tourist reviews, to the Service. Who sees which review follows the visibility table. Rules: spec 0002, "Reviews".

**Blocked by:** 15

**Status:** ready-for-agent

- [ ] `POST /api/bookings/:id/reviews` (participant) with `rating` 1–5 and an optional comment (≤ 2000): Booking `completed`, before Slot end + 14 days; direction and subject come from the caller's role; a second review from the same side → 409
- [ ] A `no_show` Booking refuses reviews
- [ ] When the second side writes, both reviews get `published_at`; the `publishDueReviews` job publishes the rest once the window closes, except for Bookings in `no_show`
- [ ] On publishing, in the same transaction: the subject's `profiles.rating_sum/count` and, for `tourist_to_guide`, the Service's rating
- [ ] `GET /api/users/:id/reviews` and `GET /api/services/:id/reviews` follow the visibility table: published Tourist-to-Guide reviews for everyone; Guide-to-Tourist reviews only for Guides and the Tourist concerned; unpublished ones only for their author
- [ ] Tests cover: refused before completion; blind until both write; published by the job after 14 days; ratings updated exactly once; a Guide review hidden from another Tourist
