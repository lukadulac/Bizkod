# 02: Refuse login and refresh for deactivated users

**Owner:** Dev B

**What to build:** A User whose account an Admin deactivated can no longer log in or refresh a session, and gets the same generic error as wrong credentials or an invalid refresh token, so the response doesn't reveal the account state. This is the auth half of user deactivation (spec 0002, "Reports and admin"). Only the auth module and its tests are touched, so it runs in parallel with 01.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Login with correct credentials for a user with `deactivated_at` set returns 401 `INVALID_CREDENTIALS`
- [ ] Refresh with a valid token of a deactivated user returns 401 `INVALID_REFRESH_TOKEN` and deletes that user's refresh tokens
- [ ] `GET /api/auth/me` with a still-valid access token of a deactivated user returns 401
- [ ] Active users are unaffected; all existing auth tests pass
