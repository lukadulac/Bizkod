This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Project conventions (BizKod)

- Decisions: `../docs/adr/0004-frontend-expo-stack.md`; domain glossary: `../CONTEXT.md` (UI says "Host" / "Tourist"; code uses `guide` / `tourist`).
- Styling: NativeWind v4 (Tailwind v3) `className` only — no `StyleSheet` unless NativeWind can't express it.
- UI primitives: **React Native Reusables** (shadcn/ui for React Native). Add a component with `npx @react-native-reusables/cli@latest add <name>` — it copies the source into `src/components/ui/`, where we own and edit it. Check the setup with `npx @react-native-reusables/cli@latest doctor`. Build app-specific components (service card, booking status…) in `src/components/` from these primitives.
- Design tokens: CSS variables in `src/global.css`, mapped to semantic Tailwind colors (`bg-primary`, `text-muted-foreground`, `border-border`…) in `tailwind.config.js`. Use semantic colors, never raw ones like `bg-neutral-900`. `src/lib/theme.ts` holds the same values for the navigation theme and native props; keep both in sync. Use `cn()` from `@/lib/utils` to merge classes.
- `tailwind-merge` stays on v2: v3 targets Tailwind v4, and NativeWind v4 uses Tailwind v3.
- All user-facing text goes through i18n (`useTranslation`, keys in `src/i18n/locales/en.json`); no hardcoded strings.
- HTTP only through `src/api/client.ts` (axios). Client state in Zustand stores under `src/store/`.
- Tokens: `expo-secure-store` on native, web fallback (refresh in localStorage, access in memory) — see ADR 0004.
- Do not commit, push or open PRs — the user handles git.
