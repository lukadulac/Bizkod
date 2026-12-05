# BizKod frontend

Expo SDK 58 + React Native + TypeScript, for iOS, Android and web. Decisions: [`docs/adr/0004-frontend-expo-stack.md`](../docs/adr/0004-frontend-expo-stack.md).

## Getting started

```bash
nvm install && nvm use        # Node 24 from .nvmrc (Expo requires ≥ 22.13)
cd frontend
npm install
npm run web                   # http://localhost:8081
npm start                     # QR code for Expo Go on the phone (same Wi-Fi as the laptop)
```

The backend must be running (`backend/README.md`). The API address is determined automatically (web → `localhost:4000`, phone → laptop IP); for a different host copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`.

| Script                            | What it does                              |
| --------------------------------- | ----------------------------------------- |
| `npm run web` / `ios` / `android` | dev server for the platform               |
| `npm run typecheck`               | `tsc --noEmit`                            |
| `npm run lint`                    | ESLint + Prettier check                   |
| `npm run format`                  | Prettier formatting                       |
| `npm run doctor`                  | `expo-doctor` (dependency compatibility) |

Add new packages with `npx expo install <package>` to get versions compatible with SDK 58.

## Structure

```
src/
  app/            Expo Router routes (each file = a screen, _layout.tsx = navigator)
  api/client.ts   the only axios instance
  components/     shared UI components
  hooks/
  i18n/           i18next setup + locales/en.json
  lib/config.ts   API address
  store/          Zustand stores
  types/          API types (mirrored from docs/specs)
  global.css      Tailwind entry for NativeWind
```
