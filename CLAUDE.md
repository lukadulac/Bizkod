# BizKod 9.1: local-connection travel app

Tourists find Services that local Guides publish in a City, reserve a time Slot, and pay through the app; payment reveals each side's phone and WhatsApp/Viber contact.

## Language rule

**Everything is in English:** code, identifiers, code comments, commit messages, docs, ADRs, specs and seed data text. Serbian appears only as a reference in parentheses in `CONTEXT.md`, and in people's names. The UI is English, translated through i18n.

## Where things are

| Path | What |
|---|---|
| `CONTEXT.md` | Domain glossary. Use these terms in code and docs. |
| `docs/user-flows.md` | How the product works for each role, for UI design |
| `docs/specs/` | Feature specs with business rules (0001 auth, 0002 marketplace) |
| `docs/database.md` | Every table, how they link, and which rules the database enforces |
| `docs/adr/` | Architecture decisions |
| `docs/research/` | Market research, sources and the pitch deck |
| `backend/` | Express 5 + TypeScript + Prisma 7 API (`route -> controller -> service`, ADR 0001) |
| `database/` | Docker Postgres, `prisma/schema.prisma` and migrations |
| `frontend/` | Expo (React Native) app for iOS, Android and web (ADR 0004); see `frontend/AGENTS.md` |

## Database conventions

- Tables plural `snake_case`, Prisma models `PascalCase`, fields `camelCase` mapped with `@map`.
- Ids are `uuid`; timestamps are `timestamptz(3)`.
- Money is an integer in minor units (cents) plus a `currency` code. Never floats.
- Rows that others depend on (users, services, bookings, payments, reviews) are never deleted: archive or deactivate, and keep `onDelete: Restrict`.
- Rules Prisma cannot express (CHECK, partial unique, exclusion) are added by hand at the end of the migration and listed in `docs/database.md`.
- After changing `schema.prisma`: `npm run db:migrate` then `npm run db:generate` in `backend/`.
