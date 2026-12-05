# 20: Docs, seed and demo pass

**Owner:** Either (whoever finishes first)

**What to build:** Once the tracks are merged, the docs and demo data match what was built, and the jury's demo script runs from a fresh database. This is the only ticket that edits shared docs (README, specs, `database.md`).

**Blocked by:** 01–19 (any dropped tickets are listed as not built)

**Status:** ready-for-agent

- [ ] The backend README lists every endpoint with its role, plus the demo test cards and `POST /api/admin/jobs/run`
- [ ] Spec 0002's status is updated to "implemented", with a list of anything not built; spec 0003 is marked done
- [ ] The seed also creates a pending city, a pending Booking and a completed Booking with one published review, so every screen has data
- [ ] A short demo script (curl or REST client file) walks the main path: publish → reserve → accept with a failing card → retry → contact shown → complete → reviews
- [ ] `npm test` and `npm run typecheck` pass on `main`
