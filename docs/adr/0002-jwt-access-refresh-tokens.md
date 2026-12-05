# 0002 — JWT access token + opozivi refresh token

**Status:** prihvaćeno (2026-12-05)

## Kontekst
Klijent može biti web (React) ili mobilni (React Native). Cookie sesije su nezgodne za RN; čist dugotrajni JWT ne može da se opozove.

## Odluka
- **Access token:** JWT, kratko traje (15 min), šalje se u `Authorization: Bearer`. Sadrži `sub` (user id) i `role`.
- **Refresh token:** nasumičan, nije JWT, traje 7 dana, u bazi se čuva samo njegov heš (tabela `refresh_tokens`). Rotira se pri svakom `/refresh` (stari se opoziva). Logout opoziva token.
- Oba tokena se vraćaju u JSON body-ju; klijent bira gde ih čuva (secure storage na RN, memorija/storage na webu).

## Posledice
- Logout i reset lozinke stvarno poništavaju pristup (najkasnije posle isteka access tokena, ≤15 min).
- Jedna dodatna tabela i endpoint. Odbačeno: samo JWT (nema opoziva), session cookie (loše za RN).
