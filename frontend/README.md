# BizKod frontend

Expo SDK 58 + React Native + TypeScript, za iOS, Android i web. Odluke: [`docs/adr/0004-frontend-expo-stack.md`](../docs/adr/0004-frontend-expo-stack.md).

## Pokretanje

```bash
nvm install && nvm use        # Node 24 iz .nvmrc (Expo traži ≥ 22.13)
cd frontend
npm install
npm run web                   # http://localhost:8081
npm start                     # QR kod za Expo Go na telefonu (isti Wi-Fi kao laptop)
```

Backend mora da radi (`backend/README.md`). Adresa API-ja se sama određuje (web → `localhost:4000`, telefon → IP laptopa); za drugi host kopiraj `.env.example` u `.env` i postavi `EXPO_PUBLIC_API_URL`.

| Skripta                           | Šta radi                                  |
| --------------------------------- | ----------------------------------------- |
| `npm run web` / `ios` / `android` | dev server za platformu                   |
| `npm run typecheck`               | `tsc --noEmit`                            |
| `npm run lint`                    | ESLint + Prettier provera                 |
| `npm run format`                  | Prettier formatiranje                     |
| `npm run doctor`                  | `expo-doctor` (kompatibilnost zavisnosti) |

Nove pakete dodaj sa `npx expo install <paket>`, tako dobijaš verzije kompatibilne sa SDK 58.

## Struktura

```
src/
  app/            Expo Router rute (svaki fajl = ekran, _layout.tsx = navigator)
  api/client.ts   jedina axios instanca
  components/     deljene UI komponente
  hooks/
  i18n/           i18next setup + locales/en.json
  lib/config.ts   adresa API-ja
  store/          Zustand store-ovi
  types/          tipovi API-ja (preslikani iz docs/specs)
  global.css      Tailwind ulaz za NativeWind
```
