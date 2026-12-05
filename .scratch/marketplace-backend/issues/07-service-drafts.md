# 07: Service drafts: create, edit, view, list mine

**Owner:** Dev A

**What to build:** A Guide creates a Service as a draft with all fields, 1–5 categories (at least one theme) and up to 10 photos, edits it (city only while it's a draft), and lists their own Services in every status. Anyone can view an active Service; the owner and Admins see every status, and others get 404. Rules: spec 0002, "Services" (field table, visibility).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] `POST /api/services` (Guide) validates every field from the spec 0002 table and creates a `draft`; a `rejected` or `merged` city is refused
- [ ] Categories: 1–5, at least one `theme`, unknown ids refused; photos attached with purpose `service_photo` and `sort_order`
- [ ] `PATCH /api/services/:id` edits the Guide's own Service in any status; changing `cityId` outside `draft` returns 409 `INVALID_STATE`; another Guide's Service returns 404
- [ ] `GET /api/services/mine` lists the caller's Services in every status
- [ ] `GET /api/services/:id` returns photos, categories, meeting point and the Guide block (name, avatar, rating, languages); non-active Services return 404 to everyone except the owner and Admins
- [ ] Tests cover validation, category rule, photo attach, city lock after draft, visibility per status and role
