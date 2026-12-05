# 0008 — Admin console on the web, tourists and guides on the phone

**Status:** accepted (2026-12-05)

## Context
The Expo app (ADR 0004) runs on iOS, Android and web, and every role could use every platform. The admin screen was a single long mobile screen. Admin work (lists of cities, reports, users) fits a large screen; tourists and guides need the phone (maps, photos, contact after payment).

## Decision
- One codebase stays. `src/lib/platform-access.ts` decides which roles a platform serves: **web → admin only; iOS/Android → tourist and guide only.**
- `src/app/(app)/_layout.tsx` guards each role group with role **and** platform. A role on the wrong platform only gets `wrong-platform`, which explains where to go and offers log out.
- The admin console (`src/app/(app)/admin/`) is a desktop layout: sidebar plus pages Overview, Cities, Reports, Users, with tables (`src/components/admin/`).
- The backend is unchanged. The platform split is UI only; the API still checks the role on every request.

## Consequences
- Testing tourist or guide flows now needs a phone or simulator (Expo Go), not the browser.
- The web build still contains the tourist and guide screens; they are unreachable, not removed.
- Changing the split is one function (`isRoleAllowedHere`).
