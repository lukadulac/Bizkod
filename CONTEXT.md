# Domain glossary

The language we use in code, documents and the presentation. If a term changes here, it changes in the code too.
How the terms fit together from the user's side: [docs/user-flows.md](docs/user-flows.md). Business rules: [spec 0002](docs/specs/0002-marketplace.md). Tables: [docs/database.md](docs/database.md).

## Marketplace

| Term (Serbian) | Meaning | In code |
|---|---|---|
| **Tourist** (Turista) | A User who travels to a City and looks for an experience with a local. Target group: young solo travelers and couples aged 20–35. | `Role.tourist` |
| **Guide** (Domaćin) | A local who offers Services. Tourists choose the *person* as much as the Service, so the Guide is shown up front on every Service card. The UI calls it "Host". | `Role.guide` |
| **City** (Grad) | Where a Service takes place. Seeded, or proposed by a Guide and approved by an Admin. | `City` / `cities` |
| **Country** (Država) | Fixed ISO list, seeded. | `Country` / `countries` |
| **Category** (Kategorija) | A theme (food & drink, nightlife…) or an audience tag (solo-friendly, family-friendly…) of a Service. | `Category` / `categories`, enum `CategoryKind` |
| **Service** (Usluga) | What a Guide offers in a City, with a price per Booking (the same for any number of guests), duration, maximum guests and a meeting point. The "post" a Guide publishes. Never deleted, only archived. | `Service` / `services` |
| **Slot** (Termin) | A concrete date and time window in which a Service can be booked. One Booking per Slot. | `ServiceSlot` / `service_slots` |
| **Subscription** (Pretplata) | The monthly fee (€9.99) a Guide pays per Service to keep it visible. | `ServiceSubscription` / `service_subscriptions` |
| **Archived** (Arhivirana) | A Service that is hidden and closed to new Bookings because its Subscription expired or an Admin deactivated it. Its history stays. | `ServiceStatus.archived` |
| **Booking** (Dogovor) | A Tourist's reservation of a Slot. Becomes paid when the Guide accepts and the card is charged. | `Booking` / `bookings` |
| **Contact reveal** (Otkrivanje kontakta) | After payment, each side sees the other's phone (and the Guide's WhatsApp/Viber and contact hours). There is no chat in the app. | rule in the bookings module |
| **Meeting** (Susret) | A paid Booking whose Slot has ended. | `BookingStatus.completed` |
| **No-show** | A Meeting reported as not having happened. Blocks reviews. | `BookingStatus.no_show` |
| **Commission** (Provizija) | The platform's share of every Booking (10%). | `bookings.commission_bps`, `platform_fee_amount` |
| **Review** (Recenzija) | A rating (1–5) and comment one side leaves about the other after a Meeting. Two directions; blind until both are written or 14 days pass. | `Review` / `reviews`, enum `ReviewDirection` |
| **Report** (Prijava) | A complaint to the Admin about a user, service, review or booking. | `Report` / `reports` |
| **Favorite** (Omiljeno) | A Service a Tourist saved. | `Favorite` / `favorites` |
| **Assistant** (Asistent) | The AI trip assistant: a chat where a User asks what to do and gets Services from the marketplace as answers. It only reads public data and never books, pays or reveals contacts. Not a Conversation between people. | `assistant` module, spec 0004 |

## Payments

| Term (Serbian) | Meaning | In code |
|---|---|---|
| **Payment method** (Kartica) | A saved card. Only the provider's token, brand, last 4 digits and expiry are stored. | `PaymentMethod` / `payment_methods` |
| **Payment** (Plaćanje) | One charge attempt, for a Booking or a Subscription period. Failed attempts are kept. | `Payment` / `payments` |
| **Refund** (Povraćaj) | Money returned on a Payment after a cancellation. | `Refund` / `refunds` |
| **Payment provider** | The service that moves money. A demo provider now, Stripe later (ADR 0005). | `PaymentProvider` interface |

## Users and access

| Term (Serbian) | Meaning | In code |
|---|---|---|
| **User** (Korisnik) | Anyone who has an account on the platform. One account = one Role. Never deleted, only deactivated. | `User` / `users` |
| **Profile** (Profil) | A User's public data (photo, bio, languages, rating) and the Guide's private contact details. | `Profile` / `profiles` |
| **Role** (Uloga) | What the User is allowed to do. Chosen at registration (Tourist or Guide) and not changed through the API. | enum `Role` |
| **Admin** | Platform operator. Cannot register; created only by the seed. | `Role.admin` |
| **File** (Fajl) | An uploaded image (profile photo, service photo, review photo). Bytes in storage, metadata in the database (ADR 0006). | `File` / `files` |

## Not in this version

These terms were in the original plan and are kept for later: **Interest profile** (what the Tourist likes, input for Recommendations), **Recommendation** (a ranked list of Guides), **Conversation** (chat in the app; replaced by the Contact reveal), **Offer** (a custom proposal sent in a Conversation), and the Guide type `person` / `business`.

**Code language:** English (tables, columns, enum values, API, comments, docs). The Serbian terms in parentheses are a reference only.

**UI language:** English (Tourist, Host); translated through i18n.
