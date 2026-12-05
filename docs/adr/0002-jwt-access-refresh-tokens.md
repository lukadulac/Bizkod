# 0002 — JWT access token + revocable refresh token

**Status:** accepted (2026-12-05)

## Context
The client can be web (React) or mobile (React Native). Cookie sessions are awkward for RN; a plain long-lived JWT cannot be revoked.

## Decision
- **Access token:** JWT, short-lived (15 min), sent in `Authorization: Bearer`. Contains `sub` (user id) and `role`.
- **Refresh token:** random, not a JWT, lives 7 days, only its hash is stored in the database (table `refresh_tokens`). Rotated on every `/refresh`: the old one gets `revoked_at`, a new one is issued.
- **Theft detection:** if an unexpired token with `revoked_at` (already rotated) arrives more than 30 s after the rotation, all sessions of that User are deleted. Within 30 s (lost response, two tabs at once) only a 401, without revoking. The rotation (revoking the old one + writing the new one) is in a single transaction.
- **Logout and password reset delete rows** instead of setting `revoked_at`. Reason (found by a test): so that a logged-out token, when sent again, is not interpreted as theft and does not shut down sessions on other devices. `revoked_at` means exclusively "replaced by rotation".
- Both tokens are returned in the JSON body; the client chooses where to store them (secure storage on RN, memory/storage on web).

## Consequences
- Logout and password reset really cancel access (at the latest after the access token expires, ≤15 min).
- One additional table and endpoint. Rejected: JWT only (no revocation), session cookie (bad for RN).
