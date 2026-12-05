# 06: Profiles: own profile, avatar, public view

**Owner:** Dev A

**What to build:** Every User can view and edit their profile (bio, languages, home country, avatar). Guides also set their private contact details (phone, WhatsApp/Viber, contact hours). Anyone can view a public profile, which never contains contact details and, for Guides, lists their active Services. Rules: spec 0002, "Profiles".

**Blocked by:** 05

**Status:** done

- [x] `GET /api/profiles/me` returns the caller's profile, with an empty profile if no row exists yet; `PUT /api/profiles/me` creates or updates it
- [x] Phone must be E.164; languages are ISO 639-1 codes; `home_country_id` must exist
- [x] Setting an avatar attaches the file (purpose `avatar`); replacing it deletes the old file from storage and the database
- [x] The response tells a Guide whether their contact is complete (phone plus WhatsApp or Viber)
- [x] `GET /api/users/:id/profile` is public: name, avatar URL, bio, languages, home country, rating average and count, and active Services for Guides; never phone, messenger flags or contact hours; a deactivated user returns 404
- [x] Tests cover editing, invalid phone, avatar replacement deleting the old file, and the public view without contact fields
