# 03: Countries, cities, categories and admin city decisions

**Owner:** Dev B

**What to build:** Guides and Tourists can list countries, approved cities and categories. A Guide can propose a missing city and sees their own pending proposals. An Admin can approve (with a time zone), merge into an approved city (moving its Services in one transaction), or reject a proposed city. Rules are in spec 0002, "Locations".

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `GET /api/countries` and `GET /api/categories` are public; categories show active ones by `sort_order`, with `kind`
- [ ] `GET /api/cities?query=&countryCode=` returns approved cities; a logged-in Guide also gets their own pending ones
- [ ] `POST /api/cities` (Guide) creates a `pending` city with a computed slug and the country's default time zone; a duplicate slug in the same country returns 409 `CITY_EXISTS` with the existing id
- [ ] `GET /api/admin/cities?status=pending` lists proposals for the Admin
- [ ] Approve requires a time zone (from the city or the request), sets `reviewed_by_id` and `reviewed_at`
- [ ] Merge moves every Service of the pending city to the target and sets `merged` and `merged_into_id` in one transaction; merging into a non-approved city or into itself is refused
- [ ] Reject sets `rejected`; Services in it stay drafts
- [ ] Non-admins get 403 on admin routes; tests cover each decision, the duplicate case and pending-city visibility
