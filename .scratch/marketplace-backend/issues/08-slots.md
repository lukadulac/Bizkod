# 08: Slots: add, repeat weekly, remove, list free

**Owner:** Dev A

**What to build:** A Guide adds Slots to their Service, optionally repeated weekly for up to 12 weeks, and removes unbooked ones. Overlaps across all of the Guide's Services are refused by the database exclusion constraint and mapped to a clear error. The Service page lists its free Slots. Rules: spec 0002, "Slots".

**Blocked by:** 07

**Status:** ready-for-agent

- [ ] `POST /api/services/:id/slots` with `startsAt` and optional `repeatWeeks` (1–12) creates Slots with `endsAt = startsAt + duration`; all or nothing
- [ ] Refused: start in the past, archived Service, more than 200 future Slots (409 `LIMIT_REACHED`), any overlap with another live Slot of the same Guide (409 `SLOT_OVERLAP`, from the constraint)
- [ ] `DELETE /api/slots/:id` sets `removed_at`; refused with 409 `SLOT_HAS_BOOKING` when a `pending`, `payment_failed` or `paid` Booking points to it
- [ ] `GET /api/services/:id/slots?from=&to=` returns free Slots only: not removed, starting at least `BOOKING_MIN_LEAD_HOURS` from now (by the clock), with no live Booking
- [ ] Tests cover repeat creation, overlap across two Services of one Guide, removal with and without a Booking, and the free-Slot rule with the fake clock
