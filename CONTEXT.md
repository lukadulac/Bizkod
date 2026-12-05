# Domain glossary

The language we use in code, documents and the presentation. If a term changes here, it changes in the code too.

| Term (Serbian) | Meaning | Note |
|---|---|---|
| **Tourist** (Turista) | A User who travels to a City and looks for an experience with a local. Target group: young solo travelers and couples aged 20–35. | |
| **Guide** (Domaćin) | A local who offers an experience. The central entity the Tourist chooses (the *person* is chosen, not a listing). The UI calls it "Host". | Type: `person` (a local with a passion) or `business` (winery, farm, craftsman...). |
| **City** (Grad) | The location where a Guide operates. The platform is regional from the start. | |
| **Interest profile** (Profil interesa) | What the Tourist likes, when they come and to which City. Input for the Recommendation. | |
| **Recommendation** (Preporuka) | A ranked list of Guides that match the Interest profile. | |
| **Conversation** (Razgovor) | A chat between a Tourist and a Guide, held through the platform. | |
| **Offer** (Ponuda) | A structured proposal the Guide sends in a Conversation: plan, date/time, duration, price. | |
| **Booking** (Dogovor) | An Offer the Tourist has accepted. The "from first step to agreement" point of the assignment. | |
| **Meeting** (Susret) | A realized Booking (the experience took place). | |
| **Review** (Recenzija) | A mutual rating that can only be left for a confirmed Meeting. | |

## Users and access

| Term (Serbian) | Meaning | In code |
|---|---|---|
| **User** (Korisnik) | Anyone who has an account on the platform. One account = one Role. | `User` / table `users` |
| **Role** (Uloga) | What the User is allowed to do. Chosen at registration (Tourist or Guide) and not changed through the API. | enum `Role` |
| **Tourist** (Turista) | (see above) | `Role.tourist` |
| **Guide** (Domaćin) | (see above). Called *guide* in code; in the UI (English) it is "Host". | `Role.guide` |
| **Admin** | Platform operator. Cannot register; created only by the seed. | `Role.admin` |

**Code language:** English (tables, columns, enum values, API). The glossary is in English; the Serbian terms in parentheses are a reference only, and the "In code" column is the mapping.

**UI language:** English (Tourist, Host); translated through i18n.
