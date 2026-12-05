# 17: Photos on Tourist reviews

**Owner:** Dev B

**What to build:** A Tourist can add up to 5 photos to their review of a Guide, uploaded through the files module and attached with `attachFiles`. The photos appear with the review once it's published and aren't served before that. Rules: spec 0002, "Reviews" and ADR 0006.

**Blocked by:** 16, 05

**Status:** ready-for-agent

- [ ] `photoFileIds` (≤ 5, purpose `review_photo`, owned by the Tourist) is accepted on a `tourist_to_guide` review and refused on a Guide's review
- [ ] Photos are attached in the same transaction as the review; someone else's file returns 404
- [ ] Review responses include photo URLs and thumbnails once the review is published
- [ ] Tests cover attaching photos, the 5-photo limit, refusal for Guides, and no photo URLs before publishing
