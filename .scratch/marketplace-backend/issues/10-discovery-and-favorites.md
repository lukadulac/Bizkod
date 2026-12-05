# 10: Discovery: service search, guide list, favorites

**Owner:** Dev A

**What to build:** Tourists search active Services in a city with filters and sorting for the map, browse the Guides who have active Services there, and save favorites. Rules: spec 0002, "Services" (search, guide list, favorites).

**Blocked by:** 08

**Status:** ready-for-agent

- [ ] `GET /api/services?cityId=` (required) returns active Services only, each with its Guide block; deactivated Guides are excluded
- [ ] Filters: `categoryIds`, `date` (has a free Slot on that local date in the city's time zone), `guests` (≤ max guests), `minPrice`, `maxPrice`, map bounds; sort by `rating`, `price` or `soonest` free Slot
- [ ] `GET /api/guides?cityId=&language=&categoryId=` returns Guides with at least one active Service in the city, sorted by rating, with their number of active Services there
- [ ] `PUT` and `DELETE /api/favorites/:serviceId` are idempotent (Tourist only); `GET /api/favorites` lists them, marking ones that are no longer active
- [ ] Tests cover each filter (including the date filter across a time-zone boundary), sorting, exclusion of non-active Services, and favorites idempotency
