# 0004 — Frontend: jedna Expo (React Native) app za iOS, Android i web

**Status:** prihvaćeno (2026-12-05)

## Kontekst
Žiri traži da proizvod radi na računaru sa kog se prezentuje i da se vidi ceo put i Turiste i Domaćina. Backend (ADR 0001–0003) je klijent-agnostičan REST API sa Bearer tokenima.

## Odluka
- **Expo SDK 58 + TypeScript (strict + `noUncheckedIndexedAccess`)**, jedan codebase za **iOS, Android i web** (`react-native-web`, web kao SPA: `web.output = "single"`).
  - Demo: Turista i Domaćin u dva browser prozora na laptopu; telefon preko Expo Go.
- **Jedna aplikacija za obe Uloge.** Posle logina se prema `role` otvara deo aplikacije za Turistu ili Domaćina (Expo Router grupe ruta, npr. `(auth)`, `(tourist)`, `(guide)`). Nema posebne app za Domaćine.
- **Navigacija:** Expo Router, rute u `src/app/`.
- **Stilovi:** NativeWind **v4.2.7** (Tailwind CSS v3). v5 je u trenutku odluke bio release candidate. Dizajn tokeni idu u `tailwind.config.js`.
- **Podaci i stanje:** **Axios** (jedna instanca u `src/api/client.ts`, interceptori za Bearer token i automatski `/auth/refresh`) + **Zustand** za klijentsko stanje (auth sesija i sl.).
- **Tokeni:** `expo-secure-store` (Keychain/Keystore) na iOS/Android. SecureStore ne postoji na webu → refresh token u `localStorage`, access token samo u memoriji. Svestan kompromis za web demo (XSS rizik za refresh token); produkcija na webu → httpOnly cookie varijanta.
- **i18n:** `i18next` + `react-i18next` + `expo-localization`. UI na **engleskom** (ciljna grupa su strani turisti); infrastruktura spremna za nove jezike (novi JSON u `src/i18n/locales` + unos u `resources`). Ključevi su tipizirani.
- **Adresa API-ja:** `EXPO_PUBLIC_API_URL` ako je postavljen; inače web → `localhost:4000`, telefon u dev-u → IP laptopa iz Expo dev servera (`hostUri`). Backend CORS i `APP_URL` gledaju na Expo web (`http://localhost:8081`).
- **Tipovi API-ja** se ručno preslikavaju u frontend (`src/types`) prema `docs/specs`. Nema zajedničkog paketa (monorepo alati nisu vredni 12h).
- **Kvalitet:** ESLint (`eslint-config-expo`) + Prettier (`prettier-plugin-tailwindcss`). Testovi frontenda nisu deo setupa.

## Posledice
- Native moduli van Expo Go zahtevaju development build; trenutno su sve zavisnosti kompatibilne sa Expo Go.
- Node ≥ 22.13 (Expo SDK 58); repo ima `.nvmrc` (24).
- Ručni tipovi mogu da se raziđu sa backendom. Ako se to pokaže kao problem → OpenAPI ili zajednički paket.
