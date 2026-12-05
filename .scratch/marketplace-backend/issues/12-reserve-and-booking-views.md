# 12: Reserve a Slot, list Bookings, guide's view of a request

**Owner:** Dev B

**What to build:** A Tourist reserves a free Slot for their group with a phone number and a saved card; nothing is charged and the Booking is pending until the Guide answers. Both sides list their Bookings, and each participant can open one. The Guide's view shows the Tourist's rating and the published Guide-to-Tourist reviews about them. Set up Services and Slots with factories; no dependency on Dev A's endpoints. Rules: spec 0002, "Bookings" (reserve, guide's view, lists).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `POST /api/bookings` (Tourist) checks: Slot free (not removed, lead time from the clock, no live Booking), Service `active`, Guide not deactivated, `1 ≤ guestsCount ≤ maxGuests`, E.164 phone, card usable by the caller (via `assertUsableCard`, or an equivalent check until ticket 04 is merged)
- [ ] Price copied: unit price, total, `commission_bps` from config, platform fee rounded half up; `respond_by = min(now + 24 h, slot start)`; status `pending`; no payment row
- [ ] A second reservation on the same Slot returns 409 `SLOT_TAKEN`, including two at the same time (relying on the partial unique index)
- [ ] `GET /api/bookings?role=tourist|guide&status=` lists the caller's Bookings, newest first
- [ ] `GET /api/bookings/:id` works for participants only (404 for anyone else) and has no `contact` block yet
- [ ] For the Guide, the Booking includes the Tourist's name, avatar, home country, languages, rating and published `guide_to_tourist` reviews
- [ ] Tests cover each refusal, the price calculation (including rounding), the concurrent reservation, and 404 for a third party
