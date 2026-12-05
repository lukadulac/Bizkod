# BizKod backend

Express 5 + TypeScript + Prisma 7 + PostgreSQL (Docker). Odluke: [`docs/adr`](../docs/adr), spec: [`docs/specs/0001-auth.md`](../docs/specs/0001-auth.md).

## Pokretanje

```bash
# 1. Baza (iz korena repoa)
cd database && docker compose up -d && cd ..

# 2. Backend
cd backend
cp .env.example .env          # postavi JWT_ACCESS_SECRET (npr. `openssl rand -hex 32`) i ADMIN_PASSWORD
npm install                   # postinstall generiše Prisma klijent
npm run db:deploy             # primeni migracije
npm run db:seed               # admin + demo turista/domaćin (lozinka: Demo12345!)
npm run dev                   # http://localhost:4000
```

Testovi koriste posebnu bazu `bizkod_test` (pravi je `database/init` pri prvom pokretanju kontejnera):

```bash
cp .env.test.example .env.test
npm test                      # odbija da radi ako baza nije *_test (testovi rade TRUNCATE)
```

| Skripta | Šta radi |
|---|---|
| `npm run dev` | server sa auto-reload-om |
| `npm test` | integracioni testovi (HTTP → prava test baza) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:migrate` | nova migracija posle izmene `database/prisma/schema.prisma` |
| `npm run db:studio` | Prisma Studio (GUI za bazu) |

## Struktura

```
src/
  app.ts                 createApp(): sastavlja Express app (bez listen-a)
  server.ts              ulazna tačka
  config/env.ts          validacija env varijabli (zod)
  lib/                   prisma klijent, AppError
  mail/                  Mailer port + Console (dev) / InMemory (test) adapteri
  middleware/            validate, requireAuth/requireRole, rate limit, error handler
  modules/auth/
    auth.routes.ts       putanja → middleware → controller
    auth.controller.ts   HTTP ↔ service, bez logike
    auth.service.ts      poslovna logika, jedini sloj koji koristi Prismu
    auth.schemas.ts      zod šeme ulaza
    tokens.ts, password.ts
  scripts/seed.ts
test/                    Vitest + supertest
```

## API (`/api/auth`)

| Metod | Putanja | Telo | Odgovor |
|---|---|---|---|
| POST | `/register` | `email, password, firstName, lastName, role: tourist\|guide` | 201 `{ user }` |
| POST | `/login` | `email, password` | 200 `{ accessToken, refreshToken, user }` |
| POST | `/refresh` | `refreshToken` | 200 `{ accessToken, refreshToken }` |
| POST | `/logout` | `refreshToken` | 204 |
| GET | `/me` | — (`Authorization: Bearer`) | 200 `{ user }` |
| POST | `/forgot-password` | `email` | 202 (van produkcije se link ispisuje u konzolu servera; u produkciji se ne šalje dok nema pravog mailera) |
| POST | `/reset-password` | `token, newPassword` | 204 |

Greške: `{ error: { code, message, details? } }`.

Iza reverse proxy-ja (nginx, PaaS) postavi `TRUST_PROXY` (npr. `1`), inače rate limit vidi samo IP proxy-ja. Vrednost `true` se odbija jer bi klijent preko `X-Forwarded-For` zaobišao rate limit.

Zaštita novih ruta:

```ts
router.post('/offers', requireAuth(config), requireRole('guide'), controller.create);
```
