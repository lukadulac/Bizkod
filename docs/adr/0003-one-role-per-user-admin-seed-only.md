# 0003 — Jedna Uloga po Korisniku, Admin samo kroz seed

**Status:** prihvaćeno (2026-12-05)

## Odluka
- `users.role` je jedna vrednost enuma `Role { admin, tourist, guide }`.
- Pri registraciji Korisnik bira `tourist` ili `guide`; API odbija `admin` (validacija, ne samo UI).
- Admin nalog nastaje isključivo seed skriptom (kredencijali iz env varijabli).

## Zašto
- Jednostavno za 12h; sprečava eskalaciju privilegija preko registracije.

## Posledice
- Osoba koja želi da bude i Turista i Domaćin treba dva naloga (svesno pojednostavljenje). Ako zatreba, prelazak na tabelu `user_roles` je migracija, ne redizajn.
