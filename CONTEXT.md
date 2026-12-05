# Glosar domena

Jezik koji koristimo u kodu, dokumentima i prezentaciji. Ako se termin ovde menja, menja se i u kodu.

| Termin | Značenje | Napomena |
|---|---|---|
| **Turista** | Korisnik koji putuje u grad i traži iskustvo sa lokalcem. Ciljna grupa: mladi solo putnici i parovi 20–35. | |
| **Domaćin** | Lokalac koji nudi iskustvo. Centralni entitet koji Turista bira (bira se *osoba*, ne listing). | Tip: `osoba` (lokalac sa strašću) ili `biznis` (vinarija, salaš, zanatlija...). |
| **Grad** | Lokacija u kojoj Domaćin deluje. Platforma je regionalna od starta. | |
| **Profil interesa** | Šta Turista voli, kada dolazi i u koji Grad. Ulaz za Preporuku. | |
| **Preporuka** | Rangiran spisak Domaćina koji odgovaraju Profilu interesa. | |
| **Razgovor** | Chat između Turiste i Domaćina, vodi se kroz platformu. | |
| **Ponuda** | Strukturisan predlog koji Domaćin šalje u Razgovoru: plan, datum/vreme, trajanje, cena. | |
| **Dogovor** | Ponuda koju je Turista prihvatio. Tačka "od prvog koraka do dogovora" iz zadatka. | |
| **Susret** | Realizovan Dogovor (iskustvo se desilo). | |
| **Recenzija** | Obostrana ocena koja se može ostaviti samo za potvrđen Susret. | |

## Korisnici i pristup

| Termin | Značenje | U kodu |
|---|---|---|
| **Korisnik** | Svako ko ima nalog na platformi. Jedan nalog = jedna Uloga. | `User` / tabela `users` |
| **Uloga** | Šta Korisnik sme da radi. Bira se pri registraciji (Turista ili Domaćin) i ne menja se kroz API. | enum `Role` |
| **Turista** | (vidi gore) | `Role.tourist` |
| **Domaćin** | (vidi gore). U kodu se zove *guide*; u prezentaciji „Domaćin“, u UI-ju (engleski) „Host“. | `Role.guide` |
| **Admin** | Operater platforme. Ne može se registrovati, nastaje samo seed-om. | `Role.admin` |

**Jezik koda:** engleski (tabele, kolone, enum vrednosti, API). Glosar ostaje na srpskom; kolona „U kodu“ je jedino mapiranje.

**Jezik UI-ja:** engleski (Tourist, Host); prevodi kroz i18n.
