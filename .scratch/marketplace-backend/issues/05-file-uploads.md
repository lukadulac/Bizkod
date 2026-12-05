# 05: Image uploads, serving and attaching

**Owner:** Dev A

**What to build:** A logged-in User uploads an image for a given purpose (avatar, service photo, review photo) and gets back an id, a URL and a thumbnail URL. The image is checked by its real bytes, re-encoded to WebP without EXIF/GPS, resized, and stored through the storage provider. Files are served by id. Other modules use the internal `attachFiles` and `fileUrls` operations (spec 0003 contracts). Rules: ADR 0006 and spec 0002, "Files".

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `POST /api/files` (multipart `file` + `purpose`, authenticated, rate-limited) returns 201 `{ id, url, thumbnailUrl }` with a `pending` row
- [ ] A non-image or a disguised file (wrong magic bytes) returns 415 `UNSUPPORTED_FILE_TYPE`; over 5 MB returns 413 `FILE_TOO_LARGE`
- [ ] The stored image has no EXIF/GPS, is at most 1600 px on the long side, and has a 400 px thumbnail; the key never contains the user's file name
- [ ] `GET /api/files/:id` (and the thumbnail) streams the image; review photos are served only once their review is published
- [ ] `attachFiles` rejects files the caller doesn't own, with the wrong purpose, or already attached (404/409), and marks attached files `ready` in the caller's transaction
- [ ] Tests cover: valid upload, 415, 413, EXIF removed (upload a JPEG with GPS data and check the stored bytes), attaching someone else's file returns 404
