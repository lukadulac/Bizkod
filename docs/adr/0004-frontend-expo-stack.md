# 0004 — Frontend: a single Expo (React Native) app for iOS, Android and web

**Status:** accepted (2026-12-05)

## Context
The jury requires the product to work on the computer it is presented from and the whole journey of both the Tourist and the Guide to be visible. The backend (ADR 0001–0003) is a client-agnostic REST API with Bearer tokens.

## Decision
- **Expo SDK 58 + TypeScript (strict + `noUncheckedIndexedAccess`)**, one codebase for **iOS, Android and web** (`react-native-web`, web as an SPA: `web.output = "single"`).
  - Demo: Tourist and Guide in two browser windows on a laptop; phone via Expo Go.
- **One application for both Roles.** After login, depending on `role`, the Tourist or Guide part of the app opens (Expo Router route groups, e.g. `(auth)`, `(tourist)`, `(guide)`). There is no separate app for Guides.
- **Navigation:** Expo Router, routes in `src/app/`.
- **Styles:** NativeWind **v4.2.7** (Tailwind CSS v3). v5 was a release candidate at the time of the decision. Design tokens are CSS variables in `src/global.css`, mapped to Tailwind colors in `tailwind.config.js`.
- **UI primitives:** React Native Reusables (the shadcn/ui port for React Native, built on NativeWind and `@rn-primitives`). Components are copied into `src/components/ui/` by its CLI, so we own the code and can match the design exactly. Colors are semantic CSS variables in `src/global.css` (light and dark), mirrored in `src/lib/theme.ts` for the navigation theme. Rejected: shadcn/ui (web/DOM only), Tamagui (its own styling system clashes with NativeWind), gluestack-ui (heavier setup than a 12-hour hackathon needs).
- **Data and state:** **Axios** (one instance in `src/api/client.ts`, interceptors for the Bearer token and automatic `/auth/refresh`) + **Zustand** for client state (auth session etc.).
- **Tokens:** `expo-secure-store` (Keychain/Keystore) on iOS/Android. SecureStore does not exist on web → refresh token in `localStorage`, access token in memory only. A conscious trade-off for the web demo (XSS risk for the refresh token); production on web → httpOnly cookie variant.
- **i18n:** `i18next` + `react-i18next` + `expo-localization`. UI in **English** (the target group is foreign tourists); infrastructure ready for new languages (new JSON in `src/i18n/locales` + an entry in `resources`). Keys are typed.
- **API address:** `EXPO_PUBLIC_API_URL` if set; otherwise web → `localhost:4000`, phone in dev → laptop IP from the Expo dev server (`hostUri`). Backend CORS and `APP_URL` point to Expo web (`http://localhost:8081`).
- **API types** are mirrored manually into the frontend (`src/types`) according to `docs/specs`. No shared package (monorepo tooling is not worth it for 12 hours).
- **Quality:** ESLint (`eslint-config-expo`) + Prettier (`prettier-plugin-tailwindcss`). Frontend tests are not part of the setup.

## Consequences
- Native modules outside Expo Go require a development build; currently all dependencies are compatible with Expo Go.
- Node ≥ 22.13 (Expo SDK 58); the repo has `.nvmrc` (24).
- Manual types can drift from the backend. If that turns out to be a problem → OpenAPI or a shared package.
