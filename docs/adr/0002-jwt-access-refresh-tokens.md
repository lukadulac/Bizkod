# 0002 — JWT access token + opozivi refresh token

**Status:** prihvaćeno (2026-12-05)

## Kontekst
Klijent može biti web (React) ili mobilni (React Native). Cookie sesije su nezgodne za RN; čist dugotrajni JWT ne može da se opozove.

## Odluka
- **Access token:** JWT, kratko traje (15 min), šalje se u `Authorization: Bearer`. Sadrži `sub` (user id) i `role`.
- **Refresh token:** nasumičan, nije JWT, traje 7 dana, u bazi se čuva samo njegov heš (tabela `refresh_tokens`). Rotira se pri svakom `/refresh`: stari dobija `revoked_at`, izdaje se novi.
- **Detekcija krađe:** ako stigne neistekao token sa `revoked_at` (već rotiran) više od 30 s posle rotacije, brišu se sve sesije tog Korisnika. Unutar 30 s (izgubljen odgovor, dva taba istovremeno) samo 401, bez gašenja. Rotacija (opoziv starog + upis novog) je u jednoj transakciji.
- **Logout i reset lozinke brišu redove** umesto da postave `revoked_at`. Razlog (otkriven testom): da se odjavljeni token ne bi pri ponovnom slanju protumačio kao krađa i ugasio sesije na drugim uređajima. `revoked_at` znači isključivo „zamenjen rotacijom“.
- Oba tokena se vraćaju u JSON body-ju; klijent bira gde ih čuva (secure storage na RN, memorija/storage na webu).

## Posledice
- Logout i reset lozinke stvarno poništavaju pristup (najkasnije posle isteka access tokena, ≤15 min).
- Jedna dodatna tabela i endpoint. Odbačeno: samo JWT (nema opoziva), session cookie (loše za RN).
