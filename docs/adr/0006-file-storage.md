# 0006 — Image uploads: metadata in Postgres, bytes in pluggable storage

**Status:** accepted (2026-12-05)

## Context
The app needs profile photos, Service photos (up to 10) and Review photos (up to 5). Uploads come from the Expo app (`expo-image-picker`, `FormData`) on iOS, Android and web. Photos of homes and meeting points can leak locations through EXIF GPS data.

## Decision
- **Database stores metadata only.** One `files` table (owner, purpose, storage key, mime type, size, width, height, SHA-256, status) plus link tables `service_photos` and `review_photos`, and `profiles.avatar_file_id`. A file is attached to at most one place.
- **Bytes live behind a `StorageProvider` interface** (`put`, `getStream`, `delete`, `publicUrl`), chosen by `STORAGE_DRIVER`:
  - `local` (now): `backend/uploads/` (git-ignored), served by the API at `/api/files/:id`;
  - `s3` (later): S3 or Cloudflare R2, same interface.
- **Upload flow:** `POST /api/files` (multipart, field `file`, plus `purpose`), authenticated and rate-limited.
  1. `multer` with memory storage and a size limit (5 MB, config).
  2. The real type is read from the file's first bytes (`file-type`); only JPEG, PNG, WebP and HEIC are accepted. The extension and `Content-Type` header are ignored.
  3. `sharp` re-encodes to WebP, caps the long side at 1600 px, **strips all metadata (EXIF/GPS)**, and writes a 400 px thumbnail at `<key>_thumb.webp`.
  4. The key is `<purpose>/<yyyy>/<mm>/<uuid>.webp`; the user's file name is never used.
  5. A `files` row is created with `status = pending` and the response is `{ id, url, thumbnailUrl }`.
- **Attach, then ready.** Saving a profile, Service or Review with file ids checks that the caller owns each file and that its `purpose` matches, then sets `status = ready`.
- **Cleanup job** deletes `pending` files older than 24 hours (storage object and row). A replaced profile photo is deleted. Service and Review photos are never deleted, because Services and Reviews are never deleted.

## Why
- One table keeps validation, ownership checks and cleanup in one module; a new kind of image is a new enum value.
- Re-encoding removes location data, normalizes formats and neutralizes malformed files.
- The interface makes the move from disk to object storage a config change.

## Consequences
- New backend dependencies: `multer`, `sharp`, `file-type`.
- Local disk does not work with several server instances; production needs the `s3` driver.
- Images are public by URL (unguessable uuid keys). Review photos are served only once the Review is published.
- Rejected: storing images in Postgres (`bytea`; bloats backups), presigned direct uploads to S3 now (more moving parts than the demo needs; a good next step).
