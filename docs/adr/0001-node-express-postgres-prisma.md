# 0001 — Node + TypeScript + Express, Postgres (Docker) + Prisma, šema u /database

**Status:** prihvaćeno (2026-12-05)

## Kontekst
12h hakaton, frontend još nije odlučen (React ili React Native). Žiri pokreće izvorni kod i ocenjuje tehnički kvalitet i odgovornost prema podacima.

## Odluka
- Monorepo: `/backend` (Node 22, TypeScript, Express), `/database`, `/frontend` (prazan za sada).
- Backend je slojevit, po feature modulima (npr. `auth`):
  - **route**: mapira HTTP metod + putanju na controller i kači middleware (validacija, `requireAuth`, `requireRole`, rate limit).
  - **controller**: čita request (validiran body/params, `req.user`), poziva service, formira HTTP odgovor (status + JSON). Nema poslovne logike ni pristupa bazi.
  - **service**: poslovna logika (heširanje, tokeni, pravila). Jedini sloj koji priča sa bazom (Prisma klijent). Ne zna za Express (`req`/`res`). Poslovne greške baca kao tipizirane `AppError`-e koje centralni error handler pretvara u `{ error: { code, message } }`.
- Baza: PostgreSQL u Dockeru (`docker compose` iz `/database`).
- ORM: Prisma 7 (driver adapter `@prisma/adapter-pg`). `schema.prisma` i migracije žive u `/database`; Prisma CLI se pokreće iz `/backend` (`prisma.config.ts` pokazuje na `/database`), a klijent se generiše u backend (`src/generated/prisma`, nije u gitu). Seed skripta je u backendu jer koristi isto heširanje lozinki kao aplikacija.
- Postgres kontejner je na host portu 5433 (5432 je čest konflikt sa lokalnim Postgres-om).

## Zašto
- Isti jezik kao frontend → deljivi tipovi.
- Prisma: tip-sigurni upiti, native Postgres enum, migracije kao čitljivi `.sql` fajlovi u gitu, parametrizovani upiti (nema SQL injection-a), Studio za demo.
- `/database` kao jedno mesto za sve o bazi.

## Posledice / kompromisi
- Složeni upiti za Preporuku (PostGIS, pgvector, full-text) idu kroz `$queryRaw` — Prisma ih ne modeluje dobro.
- `prisma generate` mora da se pokrene posle izmene šeme (vezujemo za npm skripte).
- Autorizacija je u aplikaciji (Express middleware), ne u bazi (nema RLS-a kao kod Supabase-a). Odbačeno: Supabase (auth van našeg backenda), SQLite (slabija priča o skaliranju).
